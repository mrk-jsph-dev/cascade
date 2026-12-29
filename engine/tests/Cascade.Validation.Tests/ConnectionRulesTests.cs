using System.Text.Json;

namespace Cascade.Validation.Tests;

public sealed class ConnectionRulesTests
{
    private static readonly string[] EdgeKinds = ["http", "publish", "consume", "persistence", "cache", "draft", "uses"];

    // One node of each kind; the rule only looks at the runtime type and the id.
    private static readonly Dictionary<string, Node> NodesByKind = Examples.Load(Examples.Ecommerce).Nodes
        .Concat(Examples.Load("notifications").Nodes)
        .Concat(Described())
        .Append(new TrafficSourceNode { Id = "source", Name = "Source", Slug = "source", Spec = new TrafficSourceSpec() })
        .GroupBy(KindOf)
        .ToDictionary(g => g.Key, g => g.First(), StringComparer.Ordinal);

    // One component of each described kind.
    private static IEnumerable<Node> Described()
    {
        EmptySpec spec = new();
        EmptySim sim = new();
        yield return new WebAppNode { Id = "web", Name = "Web", Slug = "web", Spec = spec, Sim = sim };
        yield return new MobileAppNode { Id = "mobile", Name = "Mobile", Slug = "mobile", Spec = spec, Sim = sim };
        yield return new FunctionNode { Id = "fn", Name = "Fn", Slug = "fn", Spec = spec, Sim = sim };
        yield return new IdentityProviderNode { Id = "idp", Name = "IdP", Slug = "idp", Spec = spec, Sim = sim };
        yield return new ObjectStorageNode { Id = "blob", Name = "Blob", Slug = "blob", Spec = spec, Sim = sim };
        yield return new CdnNode { Id = "cdn", Name = "CDN", Slug = "cdn", Spec = spec, Sim = sim };
        yield return new ModelProviderNode { Id = "modelProvider", Name = "Model provider", Slug = "model-provider", Spec = spec, Sim = sim };
        yield return new ModelGatewayNode { Id = "modelGateway", Name = "Model gateway", Slug = "model-gateway", Spec = spec, Sim = sim };
        yield return new VectorIndexNode { Id = "vectorIndex", Name = "Vector index", Slug = "vector-index", Spec = spec, Sim = sim };
        yield return new AgentNode { Id = "agent", Name = "AI agent", Slug = "ai-agent", Spec = spec, Sim = sim };
        yield return new ToolServerNode { Id = "toolServer", Name = "Tool server", Slug = "tool-server", Spec = spec, Sim = sim };
        yield return new CustomNode { Id = "custom", Name = "Custom", Slug = "custom", Spec = new CustomSpec { Icon = CustomIcon.Box }, Sim = sim };
    }

    [Fact]
    public void Matrix_matches_the_shared_fixture_for_every_triple()
    {
        using JsonDocument fixture = JsonDocument.Parse(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "documents", "fixtures", "connection-rules.json")));
        var allowed = fixture.RootElement.GetProperty("allowed").EnumerateArray()
            .Select(e => (e.GetProperty("kind").GetString()!, e.GetProperty("source").GetString()!, e.GetProperty("target").GetString()!))
            .ToHashSet();
        bool draftLinksAnyPair = fixture.RootElement.GetProperty("draftLinksAnyPair").GetBoolean();
        var described = fixture.RootElement.GetProperty("describedKinds").EnumerateArray().Select(e => e.GetString()!).ToHashSet(StringComparer.Ordinal);
        Assert.Equal(20, NodesByKind.Count);

        foreach (string kind in EdgeKinds)
        {
            foreach ((string sourceKind, Node source) in NodesByKind)
            {
                foreach ((string targetKind, Node target) in NodesByKind)
                {
                    // Distinct ids so the self-connection check does not interfere.
                    Node other = target with { Id = $"{target.Id}-other" };
                    bool expected = kind switch
                    {
                        "draft" => draftLinksAnyPair,
                        "uses" => described.Contains(sourceKind) || described.Contains(targetKind),
                        _ => allowed.Contains((kind, sourceKind, targetKind)),
                    };
                    Assert.True(expected == (ConnectionRules.Check(kind, source, other) is null), $"{kind} {sourceKind} → {targetKind}");
                }
            }
        }
    }

    [Fact]
    public void Self_connections_are_rejected()
    {
        Node service = NodesByKind["service"];

        Assert.Equal("A component cannot connect to itself.", ConnectionRules.Check("http", service, service));
        Assert.Equal("A component cannot connect to itself.", ConnectionRules.Check("draft", service, service));
    }

    private static string KindOf(Node node) => node switch
    {
        TrafficSourceNode => "trafficSource",
        GatewayNode => "gateway",
        ServiceNode => "service",
        WorkerNode => "worker",
        BrokerNode => "broker",
        DatabaseNode => "database",
        CacheNode => "cache",
        ExternalNode => "external",
        WebAppNode => "webApp",
        MobileAppNode => "mobileApp",
        FunctionNode => "function",
        IdentityProviderNode => "identityProvider",
        ObjectStorageNode => "objectStorage",
        CdnNode => "cdn",
        ModelProviderNode => "modelProvider",
        ModelGatewayNode => "modelGateway",
        VectorIndexNode => "vectorIndex",
        AgentNode => "agent",
        ToolServerNode => "toolServer",
        CustomNode => "custom",
        _ => throw new ArgumentOutOfRangeException(nameof(node)),
    };
}
