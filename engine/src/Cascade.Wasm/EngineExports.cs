using System.Diagnostics;
using System.Globalization;
using System.Runtime.InteropServices.JavaScript;
using System.Runtime.Versioning;
using System.Text;
using System.Text.Json;
using Cascade.Generation.Samples;
using Cascade.Model;
using Cascade.Model.Serialization;
using Cascade.Simulation.Benchmarks;
using Cascade.Simulation.Kernel;
using Cascade.Validation;

namespace Cascade.Wasm;

/// <summary>
/// Methods exported to JavaScript through <c>[JSExport]</c>. The JSExport source generator emits
/// marshalling stubs at build time; the worker obtains them with
/// <c>runtime.getAssemblyExports("Cascade.Wasm.dll")</c>.
/// </summary>
/// <remarks>
/// The runtime is single-threaded, and every call runs to completion on the worker's thread,
/// so a long simulation is driven as a series of short <see cref="RunFor"/> calls. Between calls
/// the worker's event loop runs, which is when batches are posted and cancel messages are seen.
/// At most one benchmark run exists per runtime instance.
/// </remarks>
[SupportedOSPlatform("browser")]
public static partial class EngineExports
{
    /// <summary>
    /// Maximum records accumulated before a slice ends, so one drained batch stays below 1 MB:
    /// 48,000 records × 21 bytes = 1,008,000 bytes. Large structured-clone messages stall both
    /// threads while they are copied, and a 30 ms slice can otherwise emit about 2 MB.
    /// </summary>
    public const int MaxBatchRecords = 48_000;

    // Kernel events per inner step. A kernel event appends at most three records (for example
    // ProcessingCompleted + Published + ProcessingStarted for the next queued request), so stopping
    // once pending records reach MaxBatchRecords - 3 × StepEvents guarantees the cap.
    private const int StepEvents = 2_000;

    private static PipelineBenchmark? s_benchmark;

    /// <summary>Returns the engine assembly version.</summary>
    [JSExport]
    public static string Version() =>
        typeof(EngineExports).Assembly.GetName().Version?.ToString() ?? "0.0.0";

    /// <summary>Creates a benchmark run from scenario JSON, replacing any previous run.</summary>
    /// <param name="scenarioJson">Camel-case JSON matching <see cref="PipelineBenchmarkScenario"/>.</param>
    [JSExport]
    public static void StartBenchmark(string scenarioJson)
    {
        PipelineBenchmarkScenario scenario =
            JsonSerializer.Deserialize(scenarioJson, BenchmarkJsonContext.Default.PipelineBenchmarkScenario)
            ?? throw new ArgumentException("Scenario JSON was null.", nameof(scenarioJson));
        s_benchmark = new PipelineBenchmark(scenario);
    }

    /// <summary>
    /// Advances the current run until it finishes, the wall-clock budget is spent, or the pending
    /// batch nears <see cref="MaxBatchRecords"/>, whichever comes first.
    /// </summary>
    /// <param name="budgetMilliseconds">Wall-clock budget for this call.</param>
    /// <returns>JSON-encoded <see cref="SliceResult"/>.</returns>
    [JSExport]
    public static string RunFor(double budgetMilliseconds)
    {
        PipelineBenchmark benchmark = Current();
        long budgetTicks = (long)(budgetMilliseconds * Stopwatch.Frequency / 1000.0);
        long started = Stopwatch.GetTimestamp();
        while (benchmark.RunSlice(StepEvents) == RunStatus.Running
            && Stopwatch.GetTimestamp() - started < budgetTicks
            && benchmark.Log.PendingCount < MaxBatchRecords - (3 * StepEvents))
        {
        }

        var result = new SliceResult(
            benchmark.Status.ToString(),
            benchmark.ProcessedEvents,
            benchmark.Log.Count,
            benchmark.VirtualTimeMicros);
        return JsonSerializer.Serialize(result, BenchmarkJsonContext.Default.SliceResult);
    }

    /// <summary>
    /// Returns records appended since the previous drain as fixed 21-byte little-endian rows.
    /// The byte[] is marshalled to a JavaScript Uint8Array copy.
    /// </summary>
    [JSExport]
    public static byte[] DrainBinaryBatch() => Current().Log.DrainBatch();

    /// <summary>
    /// Returns pending records as a JSON array of <c>{t,k,n,c,a}</c> objects. Kept only so the binary
    /// encoding can be benchmarked against JSON; the application uses <see cref="DrainBinaryBatch"/>.
    /// </summary>
    [JSExport]
    public static string DrainJsonBatch()
    {
        EventLog log = Current().Log;
        int start = log.Count - log.PendingCount;
        var json = new StringBuilder(log.PendingCount * 64).Append('[');
        for (int i = start; i < log.Count; i++)
        {
            SimEventRecord record = log[i];
            if (i > start)
            {
                json.Append(',');
            }

            json.Append(
                CultureInfo.InvariantCulture,
                $"{{\"t\":{record.Time},\"k\":{(byte)record.Kind},\"n\":{record.Node},\"c\":{record.Correlation},\"a\":{record.Attribute}}}");
        }

        log.DrainBatch();
        return json.Append(']').ToString();
    }

    /// <summary>Returns the event-log fingerprint as 16 lowercase hex digits.</summary>
    [JSExport]
    public static string Fingerprint() =>
        Current().Log.Fingerprint.ToString("x16", CultureInfo.InvariantCulture);

    /// <summary>Discards the current run so its memory can be collected.</summary>
    [JSExport]
    public static void Cancel() => s_benchmark = null;

    /// <summary>Renders the sample service and returns its deterministic ZIP archive.</summary>
    /// <param name="endpointCount">Number of endpoints to generate.</param>
    [JSExport]
    public static byte[] GenerateSampleArchive(int endpointCount) => SampleServiceScaffold.CreateArchive(endpointCount);

    /// <summary>
    /// Validates a document and returns the <see cref="ValidationReport"/> as camel-case JSON.
    /// </summary>
    /// <param name="documentJson">A current-version document, as serialized by the web app.</param>
    /// <exception cref="Cascade.Model.Serialization.DocumentFormatException">The document cannot be read.</exception>
    [JSExport]
    public static string Validate(string documentJson)
    {
        CascadeDocument document = CascadeDocumentSerializer.Deserialize(documentJson);
        return JsonSerializer.Serialize(ArchitectureValidator.Validate(document), ValidationJsonContext.Default.ValidationReport);
    }

    private static PipelineBenchmark Current() =>
        s_benchmark ?? throw new InvalidOperationException("No benchmark run has been started.");
}
