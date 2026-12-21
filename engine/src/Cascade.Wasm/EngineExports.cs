using System.Diagnostics;
using System.Globalization;
using System.Runtime.InteropServices.JavaScript;
using System.Runtime.Versioning;
using System.Text;
using System.Text.Json;
using Cascade.Catalog;
using Cascade.Generation.Compatibility;
using Cascade.Generation.Pipeline;
using Cascade.Generation.Samples;
using Cascade.Model;
using Cascade.Model.Serialization;
using Cascade.Planning;
using Cascade.Planning.Package;
using Cascade.Simulation.Benchmarks;
using Cascade.Simulation.Kernel;
using Cascade.Simulation.Runtime;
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
/// At most one run (a simulation or a benchmark) exists per runtime instance.
/// </remarks>
[SupportedOSPlatform("browser")]
public static partial class EngineExports
{
    /// <summary>
    /// Maximum event records in one drained batch, so a batch stays below 1 MB:
    /// 34,000 records × 29 bytes = 986,000 bytes. Large structured-clone messages stall both
    /// threads while they are copied.
    /// </summary>
    public const int MaxBatchRecords = 34_000;

    /// <summary>Maximum node metric rows in one drained batch (15,000 × 64 bytes = 960,000 bytes).</summary>
    public const int MaxNodeRows = 15_000;

    /// <summary>Maximum edge metric rows in one drained batch (40,000 × 24 bytes = 960,000 bytes).</summary>
    public const int MaxEdgeRows = 40_000;

    // Output a slice may leave undrained before it ends early. Draining it takes one to a few
    // batches, so memory held between slices stays around a megabyte.
    private const long SliceOutputLimitBytes = 960_000;

    // Kernel events per inner step; the wall-clock budget is checked between steps.
    private const int StepEvents = 2_000;

    private static ISimulationRun? s_run;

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
        s_run = new PipelineBenchmark(scenario);
    }

    /// <summary>Creates a simulation of one scenario of a document, replacing any previous run.</summary>
    /// <param name="documentJson">A current-version document, as serialized by the web app.</param>
    /// <param name="scenarioId">Scenario to run; empty for the document's active scenario.</param>
    /// <param name="maxEvents">Kernel-event budget, at most <see cref="SimulationOptions.MaxEventsHardCap"/>.</param>
    /// <exception cref="SimulationSetupException">The document cannot be simulated as it is.</exception>
    [JSExport]
    public static void StartSimulation(string documentJson, string scenarioId, double maxEvents)
    {
        s_run = null;
        CascadeDocument document = CascadeDocumentSerializer.Deserialize(documentJson);
        var options = new SimulationOptions
        {
            MaxEvents = (long)Math.Clamp(maxEvents, 1, SimulationOptions.MaxEventsHardCap),
            SliceOutputLimitBytes = SliceOutputLimitBytes,
        };
        s_run = new SimulationRun(document, scenarioId.Length == 0 ? null : scenarioId, options);
    }

    /// <summary>
    /// Advances the current run until it finishes, the wall-clock budget is spent, or a slice's
    /// undrained output nears one batch, whichever comes first.
    /// </summary>
    /// <param name="budgetMilliseconds">Wall-clock budget for this call.</param>
    /// <returns>JSON-encoded <see cref="SliceResult"/>.</returns>
    [JSExport]
    public static string RunFor(double budgetMilliseconds)
    {
        ISimulationRun run = Current();
        long budgetTicks = (long)(budgetMilliseconds * Stopwatch.Frequency / 1000.0);
        long started = Stopwatch.GetTimestamp();
        while (run.RunSlice(StepEvents) == RunStatus.Running
            && Stopwatch.GetTimestamp() - started < budgetTicks
            && PendingOutputBytes(run) < SliceOutputLimitBytes)
        {
        }

        var result = new SliceResult(run.Status.ToString(), run.ProcessedEvents, run.Log.Count, run.VirtualTimeMicros);
        return JsonSerializer.Serialize(result, HostJsonContext.Default.SliceResult);
    }

    /// <summary>
    /// Returns up to <see cref="MaxBatchRecords"/> of the records appended since the previous drain,
    /// as fixed 29-byte little-endian rows; call until it returns an empty array. The byte[] is
    /// marshalled to a JavaScript Uint8Array copy.
    /// </summary>
    [JSExport]
    public static byte[] DrainBinaryBatch() => Current().Log.DrainBatch(MaxBatchRecords);

    /// <summary>Returns up to <see cref="MaxNodeRows"/> pending node metric rows of the current simulation.</summary>
    [JSExport]
    public static byte[] DrainNodeMetrics() => CurrentSimulation().Metrics.DrainNodeRows(MaxNodeRows);

    /// <summary>Returns up to <see cref="MaxEdgeRows"/> pending edge metric rows of the current simulation.</summary>
    [JSExport]
    public static byte[] DrainEdgeMetrics() => CurrentSimulation().Metrics.DrainEdgeRows(MaxEdgeRows);

    /// <summary>Returns the current simulation's <see cref="SimulationSummary"/> as camel-case JSON.</summary>
    [JSExport]
    public static string Summary() =>
        JsonSerializer.Serialize(CurrentSimulation().BuildSummary(), SimulationJsonContext.Default.SimulationSummary);

    /// <summary>
    /// Returns pending records as a JSON array of <c>{t,k,n,e,c,v,d}</c> objects. Kept only so the binary
    /// encoding can be benchmarked against JSON; the application uses <see cref="DrainBinaryBatch"/>.
    /// </summary>
    [JSExport]
    public static string DrainJsonBatch()
    {
        EventLog log = Current().Log;
        int count = Math.Min(log.PendingCount, MaxBatchRecords);
        int start = log.Count - log.PendingCount;
        var json = new StringBuilder(count * 64).Append('[');
        for (int i = start; i < start + count; i++)
        {
            SimEventRecord record = log[i];
            if (i > start)
            {
                json.Append(',');
            }

            json.Append(
                CultureInfo.InvariantCulture,
                $"{{\"t\":{record.Time},\"k\":{(byte)record.Kind},\"n\":{record.Node},\"e\":{record.Edge},\"c\":{record.Correlation},\"v\":{record.Value},\"d\":{record.Detail}}}");
        }

        log.DrainBatch(Math.Max(count, 1));
        return json.Append(']').ToString();
    }

    /// <summary>Returns the event-log fingerprint as 16 lowercase hex digits.</summary>
    [JSExport]
    public static string Fingerprint() =>
        Current().Log.Fingerprint.ToString("x16", CultureInfo.InvariantCulture);

    /// <summary>Discards the current run so its memory can be collected.</summary>
    [JSExport]
    public static void Cancel() => s_run = null;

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

    /// <summary>
    /// Returns the catalog compiled into this engine (dependencies, deployment targets, practices and
    /// the descriptors of every validation and compatibility code) as camel-case JSON, so the UI is
    /// built from the same data the validator and the generator use.
    /// </summary>
    [JSExport]
    public static string Catalog() =>
        JsonSerializer.Serialize(
            new CatalogBundle(
                CatalogSet.Embedded.Dependencies,
                CatalogSet.Embedded.Providers,
                CatalogSet.Embedded.Practices,
                RuleSet.Current),
            HostJsonContext.Default.CatalogBundle);

    /// <summary>
    /// Generates a document and returns the <see cref="GenerationPreview"/> as camel-case JSON:
    /// reports, profiles, manifest and every file's text.
    /// </summary>
    /// <param name="documentJson">A current-version document, as serialized by the web app.</param>
    [JSExport]
    public static string GeneratePreview(string documentJson)
    {
        CascadeDocument document = CascadeDocumentSerializer.Deserialize(documentJson);
        GenerationResult result = GenerationPipeline.Generate(document, GeneratorVersion());
        return JsonSerializer.Serialize(GenerationPipeline.Preview(result), GenerationJsonContext.Default.GenerationPreview);
    }

    /// <summary>
    /// Generates a document and returns its deterministic ZIP archive: byte-identical to
    /// <c>cascade generate --out file.zip</c> for the same document.
    /// </summary>
    /// <exception cref="InvalidOperationException">Generation is blocked.</exception>
    [JSExport]
    public static byte[] GenerateArchive(string documentJson)
    {
        CascadeDocument document = CascadeDocumentSerializer.Deserialize(documentJson);
        return GenerationPipeline.CreateArchive(GenerationPipeline.Generate(document, GeneratorVersion()));
    }

    /// <summary>
    /// Builds the plan package for a document and returns its <see cref="PlanPreview"/> (archive
    /// name, readiness and file list) as camel-case JSON.
    /// </summary>
    /// <param name="documentJson">A current-version document, as serialized by the web app.</param>
    /// <param name="includeInfrastructure">Include the infrastructure reference when it is available.</param>
    /// <param name="includePipeline">Include the pipeline reference when it is available.</param>
    [JSExport]
    public static string PlanPreview(string documentJson, bool includeInfrastructure, bool includePipeline)
    {
        CascadeDocument document = CascadeDocumentSerializer.Deserialize(documentJson);
        PlanOptions options = new() { IncludeInfrastructure = includeInfrastructure, IncludePipeline = includePipeline };
        return JsonSerializer.Serialize(PlanPackageBuilder.Preview(PlanPackageBuilder.Build(document, options)), PlanningJsonContext.Default.PlanPreview);
    }

    /// <summary>
    /// Builds the plan package's deterministic ZIP archive: byte-identical to
    /// <c>cascade plan --out file.zip</c> for the same document.
    /// </summary>
    /// <exception cref="InvalidOperationException">The design has blocking errors.</exception>
    /// <param name="documentJson">A current-version document, as serialized by the web app.</param>
    /// <param name="includeInfrastructure">Include the infrastructure reference when it is available.</param>
    /// <param name="includePipeline">Include the pipeline reference when it is available.</param>
    [JSExport]
    public static byte[] PlanArchive(string documentJson, bool includeInfrastructure, bool includePipeline)
    {
        CascadeDocument document = CascadeDocumentSerializer.Deserialize(documentJson);
        PlanOptions options = new() { IncludeInfrastructure = includeInfrastructure, IncludePipeline = includePipeline };
        return PlanPackageBuilder.CreateArchive(PlanPackageBuilder.Build(document, options));
    }

    // Three components, as the CLI reports it, so banners and manifests match across hosts.
    private static string GeneratorVersion()
    {
        Version? version = typeof(GenerationPipeline).Assembly.GetName().Version;
        return version is null ? "0.0.0" : $"{version.Major}.{version.Minor}.{version.Build}";
    }

    private static long PendingOutputBytes(ISimulationRun run) =>
        run is SimulationRun simulation ? simulation.PendingOutputBytes : (long)run.Log.PendingCount * EventLog.RecordSize;

    private static ISimulationRun Current() =>
        s_run ?? throw new InvalidOperationException("No run has been started.");

    private static SimulationRun CurrentSimulation() =>
        s_run as SimulationRun ?? throw new InvalidOperationException("No simulation has been started.");
}
