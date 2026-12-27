using System.Globalization;
using System.Text.Json.Nodes;
using Cascade.Model.Serialization;

namespace Cascade.Simulation.Tests;

/// <summary>
/// Builds small documents for simulation tests from JSON fragments, so each test states exactly
/// the topology and parameters it depends on. Distributions default to fixed values, which makes
/// timings exact.
/// </summary>
internal sealed class TestDocument
{
    private static readonly string ExamplesRoot = Path.Combine(AppContext.BaseDirectory, "documents", "examples");

    private readonly JsonArray _nodes = [];
    private readonly JsonArray _edges = [];
    private readonly JsonArray _traffic = [];
    private readonly JsonArray _faults = [];
    private int _durationMs = 10_000;
    private uint _seed = 1;

    public static CascadeDocument Example(string name) =>
        CascadeDocumentSerializer.Deserialize(File.ReadAllText(Path.Combine(ExamplesRoot, $"{name}.cascade.json")));

    public static IEnumerable<string> ExampleNames() =>
        Directory.EnumerateFiles(ExamplesRoot, "*.cascade.json")
            .Select(p => Path.GetFileName(p).Replace(".cascade.json", string.Empty, StringComparison.Ordinal))
            .Order(StringComparer.Ordinal);

    public static string Fixed(long micros) => $$"""{"type":"fixed","valueUs":{{micros}}}""";

    public static string Resilience(int timeoutMs = 2000, int retries = 1, bool breaker = false, int minThroughput = 20, int breakMs = 5000) =>
        $$"""
        {"timeoutMs":{{timeoutMs}},
         "retry":{"enabled":{{Bool(retries > 1)}},"maxAttempts":{{retries}},"backoff":"fixed","initialMs":100,"maxMs":100,"jitter":false},
         "circuitBreaker":{"enabled":{{Bool(breaker)}},"failureRatio":0.5,"minThroughput":{{minThroughput}},"windowMs":2000,"breakMs":{{breakMs}} } }
        """;

    public TestDocument Duration(int ms)
    {
        _durationMs = ms;
        return this;
    }

    public TestDocument Seed(uint seed)
    {
        _seed = seed;
        return this;
    }

    public TestDocument Source(string id, string? operationId = null) => AddNode(id, "trafficSource",
        operationId is null ? "{}" : $$"""{"operationId":"{{operationId}}"}""", "{}");

    public TestDocument Gateway(string id, int? permitsPerSecond = null, int burst = 0, long latencyUs = 1000) => AddNode(id, "gateway",
        permitsPerSecond is null ? "{}" : $$"""{"rateLimit":{"permitsPerSecond":{{permitsPerSecond}},"burst":{{burst}} } }""",
        $$"""{"latency":{{Fixed(latencyUs)}}}""");

    /// <summary>A service; <paramref name="operations"/> is a JSON array of operations.</summary>
    public TestDocument Service(string id, string operations, int replicas = 1, int concurrency = 4, int queue = 100, long processingUs = 10_000, double errors = 0, string? resilience = null) =>
        AddNode(id, "service",
            $$"""{"replicas":{{replicas}},"concurrency":{{concurrency}},"queueCapacity":{{queue}},"operations":{{operations}},"resilience":{{resilience ?? Resilience()}}}""",
            $$"""{"processingTime":{{Fixed(processingUs)}},"errorProbability":{{Number(errors)}}}""");

    public TestDocument Worker(string id, string operations, int replicas = 1, int concurrency = 4, long processingUs = 10_000, double errors = 0, string? resilience = null) =>
        AddNode(id, "worker",
            $$"""{"replicas":{{replicas}},"concurrency":{{concurrency}},"operations":{{operations}},"resilience":{{resilience ?? Resilience()}}}""",
            $$"""{"processingTime":{{Fixed(processingUs)}},"errorProbability":{{Number(errors)}}}""");

    public TestDocument Broker(string id, string channelId, string type = "queue", int capacity = 10_000, string overflow = "reject", int maxDeliveries = 3, bool deadLetter = true, long latencyUs = 1000) =>
        AddNode(id, "broker",
            $$"""{"delivery":"at-least-once","ordering":"none","channels":[{"id":"{{channelId}}","name":"events","type":"{{type}}","capacity":{{capacity}},"overflow":"{{overflow}}","maxDeliveries":{{maxDeliveries}},"deadLetter":{{Bool(deadLetter)}}}]}""",
            $$"""{"deliveryLatency":{{Fixed(latencyUs)}}}""");

    public TestDocument Database(string id, int poolSize = 10, long readUs = 1000, long writeUs = 2000) =>
        AddNode(id, "database", $$"""{"family":"postgresql","poolSize":{{poolSize}}}""",
            $$"""{"readLatency":{{Fixed(readUs)}},"writeLatency":{{Fixed(writeUs)}}}""");

    public TestDocument Cache(string id, double hit = 0.8) =>
        AddNode(id, "cache", """{"family":"redis-compatible","ttlMs":60000}""", $$"""{"latency":{{Fixed(500)}},"hitProbability":{{Number(hit)}}}""");

    public TestDocument External(string id, long latencyUs = 50_000, double errors = 0) =>
        AddNode(id, "external", $$"""{"baseUrlEnvVar":"{{id.ToUpperInvariant().Replace('-', '_')}}_URL"}""",
            $$"""{"latency":{{Fixed(latencyUs)}},"errorProbability":{{Number(errors)}}}""");

    public TestDocument Described(string id, string kind) => AddNode(id, kind, kind == "custom" ? """{"icon":"box"}""" : "{}", "{}");

    public TestDocument Uses(string id, string from, string to) =>
        AddEdge($$"""{"kind":"uses","id":"{{id}}","source":{"nodeId":"{{from}}"},"target":{"nodeId":"{{to}}"},"spec":{} }""");

    public TestDocument Http(string id, string from, string to, int? timeoutMs = null, long networkUs = 500) => AddEdge($$"""
        {"kind":"http","id":"{{id}}","source":{"nodeId":"{{from}}"},"target":{"nodeId":"{{to}}"},
         "spec":{{HttpSpec(timeoutMs)}},"sim":{"networkLatency":{{Fixed(networkUs)}} } }
        """);

    public TestDocument Persistence(string id, string from, string to) =>
        AddEdge($$"""{"kind":"persistence","id":"{{id}}","source":{"nodeId":"{{from}}"},"target":{"nodeId":"{{to}}"},"spec":{},"sim":{} }""");

    public TestDocument CacheEdge(string id, string from, string to) =>
        AddEdge($$"""{"kind":"cache","id":"{{id}}","source":{"nodeId":"{{from}}"},"target":{"nodeId":"{{to}}"},"spec":{},"sim":{} }""");

    public TestDocument Publish(string id, string from, string broker, string channel) =>
        AddEdge($$"""{"kind":"publish","id":"{{id}}","source":{"nodeId":"{{from}}"},"target":{"nodeId":"{{broker}}","channelId":"{{channel}}"},"spec":{},"sim":{} }""");

    public TestDocument Consume(string id, string broker, string channel, string to, bool inbox = false) =>
        AddEdge($$"""{"kind":"consume","id":"{{id}}","source":{"nodeId":"{{broker}}","channelId":"{{channel}}"},"target":{"nodeId":"{{to}}"},"spec":{"idempotency":"{{(inbox ? "inbox" : "none")}}"},"sim":{} }""");

    /// <summary>Adds a traffic profile; <paramref name="pattern"/> is the pattern JSON.</summary>
    public TestDocument Traffic(string source, string pattern, string? id = null)
    {
        _traffic.Add(JsonNode.Parse($$"""{"id":"{{id ?? "t-" + source + _traffic.Count}}","sourceNodeId":"{{source}}","pattern":{{pattern}}}"""));
        return this;
    }

    public TestDocument Constant(string source, double rps) => Traffic(source, $$"""{"type":"constant","rps":{{Number(rps)}}}""");

    /// <summary>Adds a fault; <paramref name="json"/> is the fault without its id.</summary>
    public TestDocument Fault(string json)
    {
        JsonObject fault = JsonNode.Parse(json)!.AsObject();
        fault["id"] = "f" + _faults.Count.ToString(CultureInfo.InvariantCulture);
        _faults.Add(fault);
        return this;
    }

    public CascadeDocument Build()
    {
        var doc = new JsonObject
        {
            ["format"] = "cascade.architecture",
            ["schemaVersion"] = 6,
            ["id"] = "01JF0000000000000000000000",
            ["name"] = "Test",
            ["description"] = "",
            ["style"] = "microservices",
            ["createdAt"] = "2026-12-15T09:00:00.000Z",
            ["updatedAt"] = "2026-12-15T09:00:00.000Z",
            ["createdWith"] = new JsonObject { ["app"] = "0.1.0", ["engine"] = "0.1.0" },
            ["nodes"] = _nodes.DeepClone(),
            ["edges"] = _edges.DeepClone(),
            ["groups"] = new JsonArray(),
            ["contracts"] = JsonNode.Parse("""[{"id":"c-msg","name":"Msg","kind":"message","version":1,"fields":[]}]"""),
            ["pages"] = JsonNode.Parse("""[{"id":"overview","name":"Overview","kind":"architecture","layout":{"nodes":[],"groups":[],"viewport":{"x":0,"y":0,"zoom":1}},"annotations":[]}]"""),
            ["simulation"] = new JsonObject
            {
                ["scenarios"] = new JsonArray(new JsonObject
                {
                    ["id"] = "s1",
                    ["name"] = "Test",
                    ["seed"] = _seed,
                    ["durationMs"] = _durationMs,
                    ["traffic"] = _traffic.DeepClone(),
                    ["faults"] = _faults.DeepClone(),
                }),
                ["activeScenarioId"] = "s1",
            },
            ["implementation"] = JsonNode.Parse("""
                {"catalogVersion":"1.0.0","global":{"ecosystem":"dotnet","options":[],"packageVersions":[],"include":{"tests":false,"openTelemetry":false,"ci":false,"devContainer":false,"docs":false,"sampleSeed":false}},
                 "overrides":[],"deployment":{"target":"local","environment":"dev","mapping":[],"iac":"opentofu-hcl","pipeline":"github-actions-oidc"}}
                """),
            ["design"] = JsonNode.Parse("""
                {"system":{"styleDecision":{"status":"confirmed","source":"user"},"summary":""},"components":[],"applications":[],"technologies":[],
                 "patterns":[],"qualityRequirements":[],"decisions":[],"constraints":[],"assumptions":[],
                 "delivery":{"targetDecision":{"status":"unresolved"},"environments":[],"services":[],"connections":[],"pipeline":{"platformDecision":{"status":"unresolved"},"stages":[]}}}
                """),
        };
        return CascadeDocumentSerializer.Deserialize(doc.ToJsonString());
    }

    /// <summary>An HTTP operation as JSON; <paramref name="steps"/> is a JSON array.</summary>
    public static string HttpOperation(string id, string steps = "[]", string path = "/work") =>
        $$"""{"id":"{{id}}","name":"{{Pascal(id)}}","trigger":{"type":"http","method":"POST","path":"{{path}}"},"steps":{{steps}}}""";

    /// <summary>A message-triggered operation as JSON.</summary>
    public static string MessageOperation(string id, string consumeEdge, string steps = "[]") =>
        $$"""{"id":"{{id}}","name":"{{Pascal(id)}}","trigger":{"type":"message","edgeId":"{{consumeEdge}}","contractId":"c-msg"},"steps":{{steps}}}""";

    public static string Call(string edge, string? operation = null) =>
        operation is null ? $$"""{"type":"call","edgeId":"{{edge}}"}""" : $$"""{"type":"call","edgeId":"{{edge}}","operationId":"{{operation}}"}""";

    public static string Query(string edge, bool write) => $$"""{"type":"query","edgeId":"{{edge}}","mode":"{{(write ? "write" : "read")}}"}""";

    public static string PublishStep(string edge, bool outbox) =>
        $$"""{"type":"publish","edgeId":"{{edge}}","contractId":"c-msg","delivery":"{{(outbox ? "transactional-outbox" : "direct")}}"}""";

    public static string CacheGet(string edge) => $$"""{"type":"cacheGet","edgeId":"{{edge}}"}""";

    public static string CacheSet(string edge) => $$"""{"type":"cacheSet","edgeId":"{{edge}}"}""";

    private TestDocument AddNode(string id, string kind, string spec, string sim)
    {
        _nodes.Add(JsonNode.Parse($$"""{"kind":"{{kind}}","id":"{{id}}","name":"{{Pascal(id)}}","slug":"{{id}}","spec":{{spec}},"sim":{{sim}}}"""));
        return this;
    }

    private TestDocument AddEdge(string json)
    {
        _edges.Add(JsonNode.Parse(json));
        return this;
    }

    private static string Pascal(string id) =>
        string.Concat(id.Split('-').Select(p => char.ToUpperInvariant(p[0]) + p[1..]));

    private static string HttpSpec(int? timeoutMs) =>
        timeoutMs is null ? "{}" : "{\"timeoutMs\":" + timeoutMs.Value.ToString(CultureInfo.InvariantCulture) + "}";

    private static string Bool(bool value) => value ? "true" : "false";

    private static string Number(double value) => value.ToString("R", CultureInfo.InvariantCulture);
}
