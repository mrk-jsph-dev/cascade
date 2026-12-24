using System.Globalization;

namespace Cascade.Validation;

/// <summary>
/// Read-only indexes over a document, built once per validation and shared by every rule.
/// </summary>
/// <remarks>
/// Dictionaries here are used only for lookups by id. Anything a rule iterates (edges of a node,
/// operations) is a list in document order, so results never depend on hash or enumeration order.
/// When an id is duplicated, lookups resolve to its first occurrence; the duplicate itself is
/// reported by the duplicate-id rule.
/// </remarks>
internal sealed class ValidationContext
{
    private static readonly IReadOnlyList<int> NoEdges = [];

    private readonly Dictionary<string, int> _nodeIndex = new(StringComparer.Ordinal);
    private readonly Dictionary<string, int> _edgeIndex = new(StringComparer.Ordinal);
    private readonly Dictionary<string, int> _contractIndex = new(StringComparer.Ordinal);
    private readonly Dictionary<string, List<int>> _outgoing = new(StringComparer.Ordinal);
    private readonly Dictionary<string, List<int>> _incoming = new(StringComparer.Ordinal);
    private readonly Dictionary<(string NodeId, string OperationId), OperationRef> _operationIndex = [];
    private readonly List<OperationRef> _operations = [];

    public ValidationContext(CascadeDocument document)
    {
        ArgumentNullException.ThrowIfNull(document);
        Document = document;

        for (int n = 0; n < document.Nodes.Count; n++)
        {
            Node node = document.Nodes[n];
            _nodeIndex.TryAdd(node.Id, n);
            IReadOnlyList<Operation> operations = OperationsOf(node);
            for (int o = 0; o < operations.Count; o++)
            {
                var reference = new OperationRef(n, node, o, operations[o]);
                _operations.Add(reference);
                _operationIndex.TryAdd((node.Id, operations[o].Id), reference);
            }
        }

        for (int e = 0; e < document.Edges.Count; e++)
        {
            Edge edge = document.Edges[e];
            _edgeIndex.TryAdd(edge.Id, e);
            Append(_outgoing, SourceNodeId(edge), e);
            Append(_incoming, TargetNodeId(edge), e);
        }

        for (int c = 0; c < document.Contracts.Count; c++)
        {
            _contractIndex.TryAdd(document.Contracts[c].Id, c);
        }
    }

    public CascadeDocument Document { get; }

    /// <summary>Every operation of every service and worker, in document order.</summary>
    public IReadOnlyList<OperationRef> Operations => _operations;

    public static string NodePath(int index) => string.Create(CultureInfo.InvariantCulture, $"/nodes/{index}");

    public static string EdgePath(int index) => string.Create(CultureInfo.InvariantCulture, $"/edges/{index}");

    public int NodeIndexOf(string id) => _nodeIndex.TryGetValue(id, out int index) ? index : -1;

    public Node? FindNode(string id) => _nodeIndex.TryGetValue(id, out int index) ? Document.Nodes[index] : null;

    public Edge? FindEdge(string id) => _edgeIndex.TryGetValue(id, out int index) ? Document.Edges[index] : null;

    public Contract? FindContract(string id) => _contractIndex.TryGetValue(id, out int index) ? Document.Contracts[index] : null;

    public OperationRef? FindOperation(string nodeId, string operationId) =>
        _operationIndex.GetValueOrDefault((nodeId, operationId));

    /// <summary>Indices of edges that start at the node, in document order.</summary>
    public IReadOnlyList<int> OutgoingEdges(string nodeId) => _outgoing.TryGetValue(nodeId, out List<int>? list) ? list : NoEdges;

    /// <summary>Indices of edges that end at the node, in document order.</summary>
    public IReadOnlyList<int> IncomingEdges(string nodeId) => _incoming.TryGetValue(nodeId, out List<int>? list) ? list : NoEdges;

    public static IReadOnlyList<Operation> OperationsOf(Node node) => node switch
    {
        ServiceNode service => service.Spec.Operations,
        WorkerNode worker => worker.Spec.Operations,
        _ => [],
    };

    public static ResiliencePolicy? ResilienceOf(Node node) => node switch
    {
        ServiceNode service => service.Spec.Resilience,
        WorkerNode worker => worker.Spec.Resilience,
        _ => null,
    };

    public static string SourceNodeId(Edge edge) => edge switch
    {
        HttpEdge http => http.Source.NodeId,
        PublishEdge publish => publish.Source.NodeId,
        ConsumeEdge consume => consume.Source.NodeId,
        PersistenceEdge persistence => persistence.Source.NodeId,
        CacheEdge cache => cache.Source.NodeId,
        DraftEdge draft => draft.Source.NodeId,
        UsesEdge uses => uses.Source.NodeId,
        _ => throw new ArgumentOutOfRangeException(nameof(edge), edge.GetType().Name, "Unknown edge type."),
    };

    public static string TargetNodeId(Edge edge) => edge switch
    {
        HttpEdge http => http.Target.NodeId,
        PublishEdge publish => publish.Target.NodeId,
        ConsumeEdge consume => consume.Target.NodeId,
        PersistenceEdge persistence => persistence.Target.NodeId,
        CacheEdge cache => cache.Target.NodeId,
        DraftEdge draft => draft.Target.NodeId,
        UsesEdge uses => uses.Target.NodeId,
        _ => throw new ArgumentOutOfRangeException(nameof(edge), edge.GetType().Name, "Unknown edge type."),
    };

    /// <summary>The broker channel at either end of a publish or consume edge.</summary>
    public static string? ChannelId(Edge edge) => edge switch
    {
        PublishEdge publish => publish.Target.ChannelId,
        ConsumeEdge consume => consume.Source.ChannelId,
        _ => null,
    };

    public static string KindName(Edge edge) => edge switch
    {
        HttpEdge => "http",
        PublishEdge => "publish",
        ConsumeEdge => "consume",
        PersistenceEdge => "persistence",
        CacheEdge => "cache",
        DraftEdge => "draft",
        UsesEdge => "uses",
        _ => throw new ArgumentOutOfRangeException(nameof(edge), edge.GetType().Name, "Unknown edge type."),
    };

    /// <summary>Human-readable label of a node kind, as shown in the palette.</summary>
    public static string KindLabel(Node node) => node switch
    {
        TrafficSourceNode => "traffic source",
        GatewayNode => "API gateway",
        ServiceNode => "service",
        WorkerNode => "worker",
        BrokerNode => "message broker",
        DatabaseNode => "database",
        CacheNode => "cache",
        ExternalNode => "external dependency",
        WebAppNode => "web app",
        MobileAppNode => "mobile app",
        FunctionNode => "function",
        IdentityProviderNode => "identity provider",
        ObjectStorageNode => "object storage",
        CdnNode => "CDN",
        ModelProviderNode => "model provider",
        ModelGatewayNode => "model gateway",
        VectorIndexNode => "vector index",
        AgentNode => "AI agent",
        ToolServerNode => "tool server",
        CustomNode => "custom component",
        _ => throw new ArgumentOutOfRangeException(nameof(node), node.GetType().Name, "Unknown node type."),
    };

    /// <summary>Display text for an edge: "Order Service → Orders DB".</summary>
    public string EdgeLabel(Edge edge) =>
        $"{FindNode(SourceNodeId(edge))?.Name ?? SourceNodeId(edge)} → {FindNode(TargetNodeId(edge))?.Name ?? TargetNodeId(edge)}";

    public Channel? FindChannel(string nodeId, string channelId) =>
        FindNode(nodeId) is BrokerNode broker ? broker.Spec.Channels.FirstOrDefault(channel => channel.Id == channelId) : null;

    /// <summary>
    /// The timeout a caller applies to an http edge: the edge's own override, else the calling
    /// node's resilience timeout. Gateways and traffic sources have no resilience policy, so their
    /// calls have a timeout only when the edge sets one.
    /// </summary>
    public int? EffectiveTimeoutMs(HttpEdge edge) =>
        edge.Spec.TimeoutMs ?? (FindNode(edge.Source.NodeId) is { } source ? ResilienceOf(source)?.TimeoutMs : null);

    /// <summary>
    /// The operations a call step invokes, resolved through its http edge. Null when the step's
    /// edge, target node or named operation does not resolve.
    /// </summary>
    public OperationRef? CalledOperation(OperationRef caller, CallStep step) =>
        FindEdge(step.EdgeId) is HttpEdge edge
        && edge.Source.NodeId == caller.Node.Id
        && step.OperationId is { } operationId
            ? FindOperation(edge.Target.NodeId, operationId)
            : null;

    private static void Append(Dictionary<string, List<int>> map, string key, int value)
    {
        if (!map.TryGetValue(key, out List<int>? list))
        {
            list = [];
            map.Add(key, list);
        }

        list.Add(value);
    }
}
