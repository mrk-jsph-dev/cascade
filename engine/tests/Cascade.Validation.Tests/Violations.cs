using System.Text.Json.Nodes;

namespace Cascade.Validation.Tests;

/// <summary>
/// One document per rule code, each derived from the e-commerce example (which has no issues)
/// by introducing exactly the defect the rule detects.
/// </summary>
internal static class Violations
{
    public static readonly IReadOnlyDictionary<string, Func<CascadeDocument>> ByCode = new SortedDictionary<string, Func<CascadeDocument>>(StringComparer.Ordinal)
    {
        // Model
        ["CAS-E001"] = () => Examples.Ecommerce_(d => d.EdgeById("e-orders-cache")["id"] = "e-orders-db"),
        ["CAS-E002"] = () => Examples.Ecommerce_(d => d.NodeById("n-inventory")["groupId"] = "g-missing"),
        ["CAS-E003"] = () => Examples.Ecommerce_(d => d.Edges().Add(Http("e-bad", "n-orders-db", "n-orders"))),
        ["CAS-E004"] = () => Examples.Ecommerce_(d => d.NodeById("n-inventory")["slug"] = "order-service"),
        ["CAS-E005"] = () => Examples.Ecommerce_(d =>
        {
            d.Edges().Add(Http("e-orders-inventory", "n-orders", "n-inventory"));
            d.Edges().Add(Http("e-inventory-orders", "n-inventory", "n-orders"));
            d.NodeById("n-inventory")["spec"]!["operations"]!.AsArray().Add(HttpOperation("op-check", "CheckStock", "GET", "/stock", CallStep("e-inventory-orders", "op-get-order")));
            d.Operation("n-orders", "op-get-order")["steps"]!.AsArray().Add(CallStep("e-orders-inventory", "op-check"));
        }),
        ["CAS-E006"] = () => Examples.Ecommerce_(d => d.Operation("n-orders", "op-place-order")["steps"]![0]!["edgeId"] = "e-orders-cache"),
        ["CAS-E007"] = () => Examples.Ecommerce_(d => d.Operation("n-payments", "op-handle-order-placed")["trigger"]!["edgeId"] = "e-inventory-consume"),
        ["CAS-E008"] = () => Examples.Ecommerce_(d => d.Operation("n-orders", "op-place-order")["steps"]![1]!["contractId"] = "c-order"),
        ["CAS-E009"] = () => Examples.Ecommerce_(d => d.NodeById("n-orders")["spec"]!["operations"]!.AsArray().Add(HttpOperation("op-place-order-2", "PlaceOrderAgain", "POST", "/orders/"))),
        ["CAS-E010"] = () => Examples.Ecommerce_(d => d.Operation("n-payments", "op-handle-order-placed")["steps"]![0]!["operationId"] = "op-place-order"),
        ["CAS-E011"] = () => Examples.Ecommerce_(d => d.NodeById("n-shoppers")["spec"]!["operationId"] = "op-reserve-stock"),
        ["CAS-E012"] = () => Examples.Ecommerce_(d =>
        {
            for (int i = 0; i < 100; i++)
            {
                d.Nodes().Add(Cache($"n-extra-{i}", $"extra-{i}", 300_000));
            }
        }),
        ["CAS-E013"] = () => Examples.Ecommerce_(d =>
        {
            JsonObject copy = d.EdgeById("e-orders-db").Clone();
            copy["id"] = "e-orders-db-2";
            d.Edges().Add(copy);
        }),
        ["CAS-W001"] = () => Examples.Ecommerce_(d =>
        {
            d.NodeById("n-broker")["spec"]!["channels"]!.AsArray().Add(Channel("ch-orphan", "orphan", "queue"));
            d.Edges().Add(Consume("e-orphan", "ch-orphan", "n-inventory"));
        }),
        ["CAS-W002"] = () => Examples.Ecommerce_(d => d.Edges().Add(Consume("e-inventory-payments", "ch-payment-completed", "n-inventory"))),
        ["CAS-W003"] = () => Examples.Ecommerce_(d =>
        {
            d.NodeById("n-broker")["spec"]!["channels"]!.AsArray().Add(Channel("ch-audit", "audit", "queue"));
            d.Edges().Add(JsonNode.Parse("""{"kind":"publish","id":"e-audit","source":{"nodeId":"n-orders"},"target":{"nodeId":"n-broker","channelId":"ch-audit"},"spec":{},"sim":{}}""")!);
        }),
        ["CAS-W004"] = () => Examples.Ecommerce_(d => d.NodeById("n-inventory")["spec"]!["operations"] = new JsonArray()),
        ["CAS-W005"] = () => Examples.Ecommerce_(d => d.Edges().Add(JsonNode.Parse("""{"kind":"cache","id":"e-payments-cache","source":{"nodeId":"n-payments"},"target":{"nodeId":"n-orders-cache"},"spec":{},"sim":{}}""")!)),
        ["CAS-W006"] = () => Examples.Ecommerce_(d => d.Nodes().Add(Cache("n-lonely", "lonely-cache", 300_000))),
        ["CAS-W007"] = () => Examples.Ecommerce_(d =>
        {
            d.Edges().Remove(d.EdgeById("e-gateway-orders"));
            d.NodeById("n-shoppers")["spec"] = new JsonObject();
        }),
        ["CAS-W008"] = () => Examples.Ecommerce_(d => d.NodeById("n-shoppers")["spec"] = new JsonObject()),

        // Simulation
        ["CAS-E101"] = () => Examples.Ecommerce_(d => d["simulation"]!["scenarios"]![0]!["traffic"] = new JsonArray()),
        ["CAS-E102"] = () => Examples.Ecommerce_(d => d.NodeById("n-gateway")["sim"]!["latency"] = JsonNode.Parse("""{"type":"lognormal","p50Us":5000,"p99Us":1000}""")),
        ["CAS-E103"] = () => Examples.Ecommerce_(d => d.NodeById("n-orders")["sim"]!["errorProbability"] = 1.5),
        ["CAS-E104"] = () => Examples.Ecommerce_(d => d["simulation"]!["scenarios"]![1]!["faults"]![0]!["startMs"] = 200_000),
        ["CAS-E105"] = () => Examples.Ecommerce_(d => d["simulation"]!["scenarios"]![1]!["faults"]!.AsArray().Add(
            JsonNode.Parse("""{"type":"brokerDelay","id":"f-wrong","nodeId":"n-orders-db","startMs":1000,"durationMs":1000,"addedUs":5000}"""))),
        ["CAS-W101"] = () => Examples.Ecommerce_(d => d["simulation"]!["scenarios"]![1]!["faults"]![0]!["startMs"] = 100_000),
        ["CAS-I001"] = () => Examples.Ecommerce_(d => d.Edges().Add(Draft("e-draft", "n-orders-db", "n-payments"))),
        ["CAS-W103"] = () => Examples.Ecommerce_(d => d.Edges().Add(Draft("e-draft", "n-orders-db", "n-payments"))),
        ["CAS-E014"] = () => Examples.Ecommerce_(d => d["design"]!["delivery"]!["pipeline"]!["stages"] = JsonNode.Parse("""
            [{"id":"st-a","name":"Build","kind":"build","dependsOn":["st-b"],"steps":[]},
             {"id":"st-b","name":"Test","kind":"test","dependsOn":["st-a"],"steps":[]}]
            """)),
        ["CAS-W009"] = () => Examples.Ecommerce_(d => d["design"]!["delivery"]!["pipeline"]!["stages"] = JsonNode.Parse("""
            [{"id":"st-a","name":"Ship","kind":"deploy","dependsOn":[],"steps":[]}]
            """)),
        ["CAS-W010"] = () => Examples.Ecommerce_(d =>
        {
            d["design"]!["delivery"]!["environments"] = JsonNode.Parse("""[{"id":"env-prod","name":"Production","kind":"production","approval":"none"}]""");
            d["design"]!["delivery"]!["pipeline"]!["stages"] = JsonNode.Parse("""
                [{"id":"st-a","name":"Release","kind":"deploy","dependsOn":[],"environmentId":"env-prod","steps":[]}]
                """);
        }),
        ["CAS-W011"] = () => Examples.Ecommerce_(d => d["design"]!["technologies"] = JsonNode.Parse("""
            [{"id":"t-a","capability":"language-framework","scope":{"level":"component","targetId":"n-orders"},"choice":"nodejs-26","decision":{"status":"confirmed","source":"user"}},
             {"id":"t-b","capability":"data-access","scope":{"level":"component","targetId":"n-orders"},"choice":"efcore","decision":{"status":"confirmed","source":"user"}}]
            """)),
        ["CAS-W012"] = () => Examples.Ecommerce_(d =>
        {
            JsonNode delivery = d["design"]!["delivery"]!;
            delivery["target"] = "aws";
            delivery["targetDecision"] = JsonNode.Parse("""{"status":"confirmed","source":"user"}""");
            delivery["services"] = JsonNode.Parse("""[{"id":"n-orders","mappingId":"azure-container-apps","decision":{"status":"confirmed","source":"user"},"nodeIds":["n-orders"],"environments":[]}]""");
        }),
        ["CAS-W013"] = () => Examples.Ecommerce_(d =>
        {
            d["design"]!["delivery"]!["pipeline"]!["triggers"] = JsonNode.Parse("""[{"kind":"branch-updated"},{"kind":"manual"}]""");
            d["design"]!["delivery"]!["pipeline"]!["stages"] = JsonNode.Parse("""
                [{"id":"st-a","name":"Build","kind":"build","dependsOn":[],"runsOn":["manual"],"steps":[]},
                 {"id":"st-b","name":"Test","kind":"test","dependsOn":["st-a"],"steps":[]}]
                """);
        }),
        ["CAS-W014"] = () => Examples.Ecommerce_(d =>
        {
            d["design"]!["delivery"]!["environments"] = JsonNode.Parse("""[{"id":"env-dev","name":"Development","kind":"development","approval":"none"}]""");
            d["design"]!["delivery"]!["pipeline"]!["triggers"] = JsonNode.Parse("""[{"kind":"change-proposed"}]""");
            d["design"]!["delivery"]!["pipeline"]!["stages"] = JsonNode.Parse("""
                [{"id":"st-a","name":"Ship","kind":"deploy","dependsOn":[],"environmentId":"env-dev","steps":[]}]
                """);
        }),
        ["CAS-W015"] = () => Examples.Ecommerce_(d =>
        {
            d["design"]!["delivery"]!["pipeline"]!["triggers"] = JsonNode.Parse("""[]""");
            d["design"]!["delivery"]!["pipeline"]!["stages"] = JsonNode.Parse("""
                [{"id":"st-a","name":"Roll back","kind":"custom","dependsOn":[],"runWhen":"failure","steps":[]}]
                """);
        }),
        ["CAS-W016"] = () => Examples.Ecommerce_(d =>
        {
            d["design"]!["delivery"]!["pipeline"]!["triggers"] = JsonNode.Parse("""[]""");
            d["design"]!["delivery"]!["pipeline"]!["stages"] = JsonNode.Parse("""
                [{"id":"st-a","name":"Build","kind":"build","dependsOn":[],"steps":[{"id":"sp-a","action":"time-travel"}]}]
                """);
        }),
        ["CAS-W017"] = () => Cloud("""[{"id":"s-a","mappingId":"azure-container-apps","decision":D,"nodeIds":["n-orders"],"environments":[]}]"""),
        ["CAS-W018"] = () => Cloud("""[{"id":"s-a","mappingId":"azure-dns","decision":D,"nodeIds":[],"environments":[{"environmentId":"env-prod","used":false}]}]"""),
        ["CAS-W019"] = () => Cloud("""[{"id":"s-a","mappingId":"azure-container-apps","decision":D,"nodeIds":[],"scaling":{"minReplicas":1,"maxReplicas":3},"environments":[]}]"""),
        ["CAS-I003"] = () => Cloud("""[{"id":"s-a","mappingId":"azure-dns","decision":D,"nodeIds":[],"environments":[]},{"id":"s-b","mappingId":"azure-blob-storage","decision":D,"nodeIds":[],"environments":[]}]"""),
        ["CAS-I004"] = () => Cloud("""[{"id":"s-a","mappingId":"azure-dns","decision":D,"nodeIds":[],"environments":[]}]"""),
        ["CAS-I005"] = () => Cloud("""[{"id":"s-a","mappingId":"azure-postgresql-flexible","decision":D,"nodeIds":[],"environments":[]}]"""),
        ["CAS-W020"] = () => Pipeline("""[{"id":"st-a","name":"Build","kind":"build","dependsOn":[],"steps":[]}]"""),
        ["CAS-W021"] = () => Pipeline("""[{"id":"st-a","name":"Ship","kind":"deploy","dependsOn":[],"environmentId":"env-prod","steps":[{"id":"sp-a","action":"checkout"},{"id":"sp-b","action":"aws-login"}]}]"""),
        ["CAS-W022"] = () => Pipeline("""[{"id":"st-a","name":"Ship","kind":"deploy","dependsOn":[],"environmentId":"env-prod","steps":[{"id":"sp-a","action":"deploy-app"}]}]"""),
        ["CAS-W023"] = () => Pipeline("""[{"id":"st-a","name":"Build","kind":"build","dependsOn":[],"steps":[{"id":"sp-a","action":"image-build","nodeId":"n-orders"}]}]"""),
        ["CAS-I006"] = () => Pipeline("""[{"id":"st-a","name":"Ship","kind":"deploy","dependsOn":[],"environmentId":"env-prod","steps":[{"id":"sp-a","action":"deploy-app"}]}]"""),
        ["CAS-I007"] = () => Pipeline("""[{"id":"st-a","name":"Ship","kind":"deploy","dependsOn":[],"environmentId":"env-prod","steps":[{"id":"sp-a","action":"deploy-app"}]}]"""),
        ["CAS-W102"] = () => Examples.Ecommerce_(d => d["simulation"]!["scenarios"]![0]!["traffic"]![0]!["pattern"]!["meanRps"] = 0),

        // Practice
        ["CAS-P001"] = () => Examples.Ecommerce_(d => d.Operation("n-orders", "op-place-order")["steps"]![1]!["delivery"] = "direct"),
        ["CAS-P002"] = () => Examples.Ecommerce_(d => d.EdgeById("e-payments-consume")["spec"]!["idempotency"] = "none"),
        ["CAS-P003"] = () => Examples.Ecommerce_(d => d.NodeById("n-broker")["spec"]!["channels"]![0]!["deadLetter"] = false),
        ["CAS-P004"] = () => Examples.Ecommerce_(d => d.NodeById("n-orders")["spec"]!["resilience"]!["retry"]!["backoff"] = "fixed"),
        ["CAS-P005"] = () => Examples.Ecommerce_(d => d.EdgeById("e-gateway-orders")["spec"] = new JsonObject()),
        ["CAS-P006"] = () => Examples.Ecommerce_(d =>
        {
            d.Edges().Add(Http("e-orders-inventory", "n-orders", "n-inventory"));
            d.Edges().Add(Http("e-inventory-provider", "n-inventory", "n-provider", timeoutMs: 1000));
            d.NodeById("n-inventory")["spec"]!["operations"]!.AsArray().Add(HttpOperation("op-check", "CheckStock", "GET", "/stock", CallStep("e-inventory-provider", null)));
            d.Operation("n-orders", "op-place-order")["steps"]!.AsArray().Add(CallStep("e-orders-inventory", "op-check"));
        }),
        ["CAS-P007"] = () => Examples.Ecommerce_(d => d.NodeById("n-payments")["spec"]!["resilience"]!["circuitBreaker"]!["enabled"] = false),
        ["CAS-P008"] = () => Examples.Ecommerce_(d => d.Edges().Add(JsonNode.Parse("""{"kind":"persistence","id":"e-inventory-orders-db","source":{"nodeId":"n-inventory"},"target":{"nodeId":"n-orders-db"},"spec":{},"sim":{}}""")!)),
        ["CAS-P009"] = () => Examples.Ecommerce_(d =>
        {
            JsonArray steps = d.Operation("n-payments", "op-handle-order-placed")["steps"]!.AsArray();
            for (int i = 0; i < 5; i++)
            {
                steps.Add(CallStep("e-payments-provider", null));
            }
        }),
        ["CAS-P010"] = () => Examples.Ecommerce_(d => d.NodeById("n-orders")["spec"]!["replicas"] = 1),
        ["CAS-P011"] = () => Examples.Ecommerce_(d => d.NodeById("n-orders")["spec"]!["queueCapacity"] = 100_000),
        ["CAS-P012"] = () => Examples.Ecommerce_(d => d.Operation("n-inventory", "op-reserve-stock")["trigger"]!["contractId"] = "c-payment-completed"),
        ["CAS-P013"] = () => Examples.Ecommerce_(d => d.NodeById("n-orders-cache")["spec"]!["ttlMs"] = 90_000_000),
    };

    private const string Production = """[{"id":"env-prod","name":"Production","kind":"production","approval":"manual"}]""";

    /// <summary>The e-commerce example with a confirmed Azure cloud, one production environment and <paramref name="services"/>; <c>D</c> stands for a confirmed decision.</summary>
    internal static CascadeDocument Cloud(string services, string connections = "[]") => Examples.Ecommerce_(d =>
    {
        JsonNode delivery = d["design"]!["delivery"]!;
        delivery["target"] = "azure";
        delivery["targetDecision"] = JsonNode.Parse("""{"status":"confirmed","source":"user"}""");
        delivery["environments"] = JsonNode.Parse(Production);
        delivery["services"] = JsonNode.Parse(services.Replace("\"decision\":D", "\"decision\":{\"status\":\"confirmed\",\"source\":\"user\"}", StringComparison.Ordinal));
        delivery["connections"] = JsonNode.Parse(connections);
    });

    /// <summary>The e-commerce example with a test environment, a production environment and <paramref name="stages"/>.</summary>
    internal static CascadeDocument Pipeline(string stages) => Examples.Ecommerce_(d =>
    {
        JsonNode delivery = d["design"]!["delivery"]!;
        delivery["environments"] = JsonNode.Parse("""[{"id":"env-test","name":"Test","kind":"test","approval":"none"},{"id":"env-prod","name":"Production","kind":"production","approval":"manual"}]""");
        delivery["pipeline"]!["stages"] = JsonNode.Parse(stages);
    });

    public static JsonNode Draft(string id, string source, string target) =>
        new JsonObject
        {
            ["kind"] = "draft",
            ["id"] = id,
            ["source"] = new JsonObject { ["nodeId"] = source },
            ["target"] = new JsonObject { ["nodeId"] = target },
            ["spec"] = new JsonObject(),
        };

    public static JsonNode Http(string id, string source, string target, int? timeoutMs = null)
    {
        var spec = new JsonObject();
        if (timeoutMs is { } timeout)
        {
            spec["timeoutMs"] = timeout;
        }

        return new JsonObject
        {
            ["kind"] = "http",
            ["id"] = id,
            ["source"] = new JsonObject { ["nodeId"] = source },
            ["target"] = new JsonObject { ["nodeId"] = target },
            ["spec"] = spec,
            ["sim"] = new JsonObject(),
        };
    }

    public static JsonNode Consume(string id, string channelId, string target) => JsonNode.Parse(
        $$$"""{"kind":"consume","id":"{{{id}}}","source":{"nodeId":"n-broker","channelId":"{{{channelId}}}"},"target":{"nodeId":"{{{target}}}"},"spec":{"idempotency":"inbox"},"sim":{}}""")!;

    public static JsonNode Channel(string id, string name, string type) => JsonNode.Parse(
        $$$"""{"id":"{{{id}}}","name":"{{{name}}}","type":"{{{type}}}","capacity":1000,"overflow":"reject","maxDeliveries":5,"deadLetter":true}""")!;

    public static JsonNode Cache(string id, string slug, int ttlMs) => JsonNode.Parse(
        $$$"""{"kind":"cache","id":"{{{id}}}","name":"{{{slug}}}","slug":"{{{slug}}}","spec":{"family":"redis-compatible","ttlMs":{{{ttlMs}}}},"sim":{"latency":{"type":"fixed","valueUs":500},"hitProbability":0.8}}""")!;

    public static JsonNode CallStep(string edgeId, string? operationId)
    {
        var step = new JsonObject { ["type"] = "call", ["edgeId"] = edgeId };
        if (operationId is not null)
        {
            step["operationId"] = operationId;
        }

        return step;
    }

    public static JsonNode HttpOperation(string id, string name, string method, string path, params JsonNode[] steps) => new JsonObject
    {
        ["id"] = id,
        ["name"] = name,
        ["trigger"] = new JsonObject { ["type"] = "http", ["method"] = method, ["path"] = path },
        ["steps"] = new JsonArray(steps),
    };
}
