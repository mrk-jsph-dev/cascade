using System.Diagnostics;
using System.Globalization;
using System.Security.Cryptography;
using System.Text.Json;
using Cascade.Model;
using Cascade.Model.Serialization;
using Cascade.Planning;
using Cascade.Planning.Comparison;
using Cascade.Planning.Package;
using Cascade.Simulation.Benchmarks;
using Cascade.Simulation.Kernel;
using Cascade.Simulation.Runtime;
using Cascade.Validation;

// Native host for the engine libraries. It runs exactly the same code as the browser build, so
// its fingerprints and plan archive hashes serve as reference values for cross-runtime comparisons.
//
//   cascade bench-sim [--seed N] [--rate R] [--events N] [--duration-s S]
//   cascade validate <document.cascade.json> [--fail-on error|warning]
//   cascade simulate <document.cascade.json> [--scenario ID] [--events N]
//   cascade plan <document.cascade.json> --out <dir|file.zip> [--design all|architecture|cloud|pipeline] [--include infrastructure,pipeline,terraform] [--since <earlier.cascade.json>]
//   cascade compare <before.cascade.json> <after.cascade.json>
//   cascade images <document.cascade.json> --out <file.svg|file.zip> [--page ID]
//   cascade rules [--out file.json]
//
// Exit codes: 0 success, 1 runtime failure or validation failure, 2 usage error.
try
{
    return args.FirstOrDefault() switch
    {
        "bench-sim" => RunBenchmark(new CliOptions(args[1..])),
        "validate" when args.Length >= 2 => ValidateDocument(args[1], new CliOptions(args[2..])),
        "simulate" when args.Length >= 2 => SimulateDocument(args[1], new CliOptions(args[2..])),
        "plan" when args.Length >= 2 => PlanDocument(args[1], new CliOptions(args[2..])),
        "compare" when args.Length == 3 => CompareDocuments(args[1], args[2]),
        "images" when args.Length >= 2 => PageImagesOf(args[1], new CliOptions(args[2..])),
        "rules" => WriteRules(new CliOptions(args[1..])),
        _ => Usage(),
    };
}
catch (UsageException ex)
{
    Console.Error.WriteLine($"error: {ex.Message}");
    return Usage();
}
catch (Exception ex) when (ex is DocumentFormatException or SimulationSetupException or KeyNotFoundException)
{
    Console.Error.WriteLine($"error: {ex.Message}");
    return 1;
}
catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
{
    // A path that does not exist, is a folder, or may not be read or written.
    Console.Error.WriteLine($"error: {ex.Message}");
    return 1;
}
catch (ArgumentException ex)
{
    Console.Error.WriteLine($"error: {ex.Message}");
    return 2;
}

static int RunBenchmark(CliOptions options)
{
    var scenario = new PipelineBenchmarkScenario
    {
        Seed = options.GetUInt32("--seed", 42),
        ArrivalsPerSecond = options.GetDouble("--rate", 500),
        MaxEvents = options.GetInt64("--events", 500_000),
        DurationMicros = checked(options.GetInt64("--duration-s", 300) * 1_000_000),
    };

    long started = Stopwatch.GetTimestamp();
    var benchmark = new PipelineBenchmark(scenario);
    while (benchmark.RunSlice(10_000) == RunStatus.Running)
    {
    }

    double wallMs = Stopwatch.GetElapsedTime(started).TotalMilliseconds;
    var summary = new BenchmarkRunSummary(
        benchmark.Status.ToString(),
        benchmark.ProcessedEvents,
        benchmark.Log.Count,
        benchmark.VirtualTimeMicros,
        benchmark.Log.Fingerprint.ToString("x16", CultureInfo.InvariantCulture),
        Math.Round(wallMs, 1),
        Math.Round(benchmark.ProcessedEvents / (wallMs / 1000.0)));
    Console.WriteLine(JsonSerializer.Serialize(summary, BenchmarkJsonContext.Default.BenchmarkRunSummary));
    return 0;
}

// Prints the validation report as JSON. Fails (exit 1) when the report has errors, or with
// --fail-on warning also when it has warnings, so CI can gate on curated documents.
static int ValidateDocument(string path, CliOptions options)
{
    string failOn = options.GetString("--fail-on") ?? "error";
    if (failOn is not ("error" or "warning"))
    {
        throw new UsageException($"invalid value '{failOn}' for --fail-on");
    }

    CascadeDocument document = CascadeDocumentSerializer.Deserialize(File.ReadAllBytes(path));
    ValidationReport report = ArchitectureValidator.Validate(document);
    Console.WriteLine(JsonSerializer.Serialize(report, ValidationJsonContext.Default.ValidationReport));
    bool failed = report.Counts.Errors > 0 || (failOn == "warning" && report.Counts.Warnings > 0);
    return failed ? 1 : 0;
}

// Runs one scenario to the end and prints its summary, whose fingerprints are the reference values
// for the browser's determinism checks.
static int SimulateDocument(string path, CliOptions options)
{
    CascadeDocument document = CascadeDocumentSerializer.Deserialize(File.ReadAllBytes(path));
    var settings = new SimulationOptions { MaxEvents = options.GetInt64("--events", new SimulationOptions().MaxEvents) };
    var run = new SimulationRun(document, options.GetString("--scenario"), settings);
    while (run.RunSlice(10_000) == RunStatus.Running)
    {
    }

    Console.WriteLine(JsonSerializer.Serialize(run.BuildSummary(), SimulationJsonContext.Default.SimulationSummary));
    return 0;
}

// Writes the plan package of the project, or of the design --design names; prints its root, file count, size and SHA-256.
// The archive bytes equal the browser engine's for the same document. With --since it is a change plan:
// the same package plus what changed since that earlier design.
static int PlanDocument(string path, CliOptions options)
{
    string output = options.GetString("--out") ?? throw new UsageException("--out is required");
    CascadeDocument document = CascadeDocumentSerializer.Deserialize(File.ReadAllBytes(path));
    PlanOptions include = PlanOptionsFrom(options.GetString("--include")) with { Design = DesignFrom(options.GetString("--design")) };
    PlanPackage package = options.GetString("--since") is { } earlier
        ? PlanPackageBuilder.BuildChange(CascadeDocumentSerializer.Deserialize(File.ReadAllBytes(earlier)), document, include)
        : PlanPackageBuilder.Build(document, include);
    if (!package.Readiness.Exportable)
    {
        Console.Error.WriteLine($"error: {package.Readiness.BlockedReason}");
        return 1;
    }

    byte[] archive = PlanPackageBuilder.CreateArchive(package);
    if (output.EndsWith(".zip", StringComparison.OrdinalIgnoreCase))
    {
        File.WriteAllBytes(output, archive);
    }
    else
    {
        foreach (PlanFile file in package.Files)
        {
            string target = Path.Combine(output, package.Root, file.Path);
            Directory.CreateDirectory(Path.GetDirectoryName(target)!);
            File.WriteAllText(target, file.Content, new System.Text.UTF8Encoding(encoderShouldEmitUTF8Identifier: false));
        }
    }

    string sha256 = Convert.ToHexStringLower(SHA256.HashData(archive));
    string level = package.Readiness.Design.Level.ToString();
    Console.WriteLine($$"""{"root":"{{package.Root}}","files":{{package.Files.Count}},"bytes":{{archive.Length}},"sha256":"{{sha256}}","readiness":"{{level}}"}""");
    return 0;
}

// Prints what differs between two versions of a design as JSON, the same text as the browser engine's.
// Differences are not a failure, so the exit code is 0 either way.
static int CompareDocuments(string before, string after)
{
    DesignComparison comparison = DesignComparer.Compare(
        CascadeDocumentSerializer.Deserialize(File.ReadAllBytes(before)),
        CascadeDocumentSerializer.Deserialize(File.ReadAllBytes(after)));
    Console.WriteLine(JsonSerializer.Serialize(comparison, PlanningJsonContext.Default.DesignComparison));
    return 0;
}

// One page as an SVG (--page), or every page in a ZIP: the same bytes as the browser's image export.
static int PageImagesOf(string path, CliOptions options)
{
    string output = options.GetString("--out") ?? throw new UsageException("--out is required");
    CascadeDocument document = CascadeDocumentSerializer.Deserialize(File.ReadAllBytes(path));
    string? pageId = options.GetString("--page");
    byte[] bytes = pageId is null
        ? PageImages.Archive(document)
        : new System.Text.UTF8Encoding(encoderShouldEmitUTF8Identifier: false).GetBytes(PageImages.Svg(document, pageId));
    File.WriteAllBytes(output, bytes);
    string sha256 = Convert.ToHexStringLower(SHA256.HashData(bytes));
    Console.WriteLine($$"""{"bytes":{{bytes.Length}},"sha256":"{{sha256}}"}""");
    return 0;
}

// "--design cloud" asks for the plan of that design only; "all", the default, for the whole project.
static DesignArea? DesignFrom(string? design) => design switch
{
    null or "all" => null,
    "architecture" => DesignArea.Architecture,
    "cloud" => DesignArea.Cloud,
    "pipeline" => DesignArea.Pipeline,
    _ => throw new UsageException($"--design takes all, architecture, cloud or pipeline, got '{design}'"),
};

// "--include infrastructure,pipeline,terraform" asks for the optional reference artifacts; each is included only
// when it is available for the design, exactly as in the browser's export dialog.
static PlanOptions PlanOptionsFrom(string? include)
{
    string[] parts = include?.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries) ?? [];
    string? unknown = parts.FirstOrDefault(p => p is not ("infrastructure" or "pipeline" or "terraform"));
    if (unknown is not null)
    {
        throw new UsageException($"--include takes infrastructure, pipeline and/or terraform, got '{unknown}'");
    }

    return new PlanOptions
    {
        IncludeInfrastructure = parts.Contains("infrastructure"),
        IncludePipeline = parts.Contains("pipeline"),
        IncludeTerraform = parts.Contains("terraform"),
    };
}

// Descriptors of every validation code; the web app's rule reference is this
// output checked in as apps/web/app/docs/rules.json.
static int WriteRules(CliOptions options)
{
    string json = RuleSet.Current.ToJson();
    string? output = options.GetString("--out");
    if (output is null)
    {
        Console.Write(json);
    }
    else
    {
        File.WriteAllText(output, json);
    }

    return 0;
}

static int Usage()
{
    Console.Error.WriteLine(
        "usage: cascade bench-sim [--seed N] [--rate R] [--events N] [--duration-s S]\n" +
        "       cascade validate <document.cascade.json> [--fail-on error|warning]\n" +
        "       cascade simulate <document.cascade.json> [--scenario ID] [--events N]\n" +
        "       cascade plan <document.cascade.json> --out <dir|file.zip> [--design all|architecture|cloud|pipeline] [--include infrastructure,pipeline,terraform] [--since <earlier.cascade.json>]\n" +
        "       cascade compare <before.cascade.json> <after.cascade.json>\n" +
        "       cascade images <document.cascade.json> --out <file.svg|file.zip> [--page ID]\n" +
        "       cascade rules [--out file.json]");
    return 2;
}

/// <summary>Parses <c>--name value</c> pairs and converts values with invariant culture.</summary>
internal sealed class CliOptions
{
    private readonly Dictionary<string, string> _values = new(StringComparer.Ordinal);

    public CliOptions(string[] args)
    {
        for (int i = 0; i < args.Length; i += 2)
        {
            if (!args[i].StartsWith("--", StringComparison.Ordinal) || i + 1 >= args.Length)
            {
                throw new UsageException($"expected '--option value' pairs, got '{args[i]}'");
            }

            _values[args[i]] = args[i + 1];
        }
    }

    public string? GetString(string name) => _values.GetValueOrDefault(name);

    public int GetInt32(string name, int fallback) =>
        Parse(name, fallback, static (string s, out int v) => int.TryParse(s, NumberStyles.Integer, CultureInfo.InvariantCulture, out v));

    public long GetInt64(string name, long fallback) =>
        Parse(name, fallback, static (string s, out long v) => long.TryParse(s, NumberStyles.Integer, CultureInfo.InvariantCulture, out v));

    public uint GetUInt32(string name, uint fallback) =>
        Parse(name, fallback, static (string s, out uint v) => uint.TryParse(s, NumberStyles.Integer, CultureInfo.InvariantCulture, out v));

    public double GetDouble(string name, double fallback) =>
        Parse(name, fallback, static (string s, out double v) => double.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out v) && double.IsFinite(v));

    private T Parse<T>(string name, T fallback, TryParser<T> tryParse)
    {
        if (!_values.TryGetValue(name, out string? raw))
        {
            return fallback;
        }

        return tryParse(raw, out T value)
            ? value
            : throw new UsageException($"invalid value '{raw}' for {name}");
    }

    private delegate bool TryParser<T>(string text, out T value);
}

/// <summary>Raised for malformed command-line input; reported with usage text and exit code 2.</summary>
internal sealed class UsageException(string message) : Exception(message);
