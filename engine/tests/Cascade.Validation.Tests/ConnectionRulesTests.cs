using System.Text.Json;

namespace Cascade.Validation.Tests;

public sealed class ConnectionRulesTests
{
    private static readonly string[] EdgeKinds = ["http", "publish", "consume", "persistence", "cache", "draft"];

    // One node of each kind; the rule only looks at the runtime type and the id.
    private static readonly Dictionary<string, Node> NodesByKind = Examples.Load(Examples.Ecommerce).Nodes
        .Concat(Examples.Load("notifications").Nodes)
        .GroupBy(KindOf)
        .ToDictionary(g => g.Key, g => g.First(), StringComparer.Ordinal);

    [Fact]
    public void Matrix_matches_the_shared_fixture_for_every_triple()
    {
        using JsonDocument fixture = JsonDocument.Parse(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "documents", "fixtures", "connection-rules.json")));
        var allowed = fixture.RootElement.GetProperty("allowed").EnumerateArray()
            .Select(e => (e.GetProperty("kind").GetString()!, e.GetProperty("source").GetString()!, e.GetProperty("target").GetString()!))
            .ToHashSet();
        bool draftLinksAnyPair = fixture.RootElement.GetProperty("draftLinksAnyPair").GetBoolean();
        Assert.Equal(8, NodesByKind.Count);

        foreach (string kind in EdgeKinds)
        {
            foreach ((string sourceKind, Node source) in NodesByKind)
            {
                foreach ((string targetKind, Node target) in NodesByKind)
                {
                    // Distinct ids so the self-connection check does not interfere.
                    Node other = target with { Id = $"{target.Id}-other" };
                    bool expected = kind == "draft" ? draftLinksAnyPair : allowed.Contains((kind, sourceKind, targetKind));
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
        _ => throw new ArgumentOutOfRangeException(nameof(node)),
    };
}
