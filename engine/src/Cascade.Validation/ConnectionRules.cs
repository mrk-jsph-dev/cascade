namespace Cascade.Validation;

/// <summary>
/// Which components may be connected by which kind of edge. The web app enforces the same matrix
/// when a connection is drawn (apps/web/app/studio/connectionRules.ts); this copy re-checks
/// documents that were imported or edited outside the app.
/// </summary>
public static class ConnectionRules
{
    /// <summary>
    /// Returns null when an edge of <paramref name="edgeKind"/> from <paramref name="source"/> to
    /// <paramref name="target"/> is allowed, otherwise the reason it is not.
    /// </summary>
    /// <param name="edgeKind">Edge kind as serialized: http, publish, consume, persistence, cache or draft.</param>
    /// <param name="source">Node the edge starts at.</param>
    /// <param name="target">Node the edge ends at.</param>
    public static string? Check(string edgeKind, Node source, Node target)
    {
        ArgumentNullException.ThrowIfNull(edgeKind);
        ArgumentNullException.ThrowIfNull(source);
        ArgumentNullException.ThrowIfNull(target);

        if (source.Id == target.Id)
        {
            return "A component cannot connect to itself.";
        }

        bool allowed = edgeKind switch
        {
            "http" => (source, target) switch
            {
                (TrafficSourceNode, GatewayNode or ServiceNode) => true,
                (GatewayNode, ServiceNode) => true,
                (ServiceNode or WorkerNode, ServiceNode or ExternalNode) => true,
                _ => false,
            },
            "publish" => source is ServiceNode or WorkerNode && target is BrokerNode,
            "consume" => source is BrokerNode && target is ServiceNode or WorkerNode,
            "persistence" => source is ServiceNode or WorkerNode && target is DatabaseNode,
            "cache" => source is ServiceNode or WorkerNode && target is CacheNode,

            // A draft has no meaning yet, so any two different components may be linked by one.
            "draft" => true,

            // Components Cascade does not simulate are related to others only by described use.
            "uses" => source is DescriptiveNode || target is DescriptiveNode,
            _ => false,
        };

        return allowed
            ? null
            : $"{(edgeKind == "http" ? "An HTTP" : $"A {edgeKind}")} connection cannot go from {WithArticle(source)} to {WithArticle(target)}.";
    }

    private static string WithArticle(Node node)
    {
        string label = ValidationContext.KindLabel(node);
        return label[0] is 'a' or 'e' or 'i' or 'o' or 'u' or 'A' or 'E' or 'I' or 'O' or 'U' ? $"an {label}" : $"a {label}";
    }
}
