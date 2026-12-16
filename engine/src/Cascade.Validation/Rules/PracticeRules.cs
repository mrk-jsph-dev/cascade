using System.Globalization;
using static System.FormattableString;

namespace Cascade.Validation.Rules;

internal sealed class DualWriteRule() : ValidationRule(
    "CAS-P001",
    "Dual write",
    RuleScope.Practice,
    IssueSeverity.Warning,
    "An operation that writes to its database and publishes directly can commit one without the other when it fails in between. A transactional outbox stores the message in the same transaction and publishes it afterwards.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        foreach (OperationRef op in context.Operations)
        {
            bool writes = op.Operation.Steps.Any(s => s is QueryStep { Mode: QueryMode.Write });
            for (int s = 0; s < op.Operation.Steps.Count; s++)
            {
                if (op.Operation.Steps[s] is not PublishStep publish)
                {
                    continue;
                }

                report.Applies();
                if (writes && publish.Delivery == PublishDelivery.Direct)
                {
                    report.AddForNode(
                        $"{op.DisplayName} writes to a database and publishes directly; a failure between the two loses the message or publishes an uncommitted change.",
                        op.Node.Id,
                        Invariant($"{op.Path}/steps/{s}/delivery"),
                        RuleReport.Fix(
                            "Use transactional outbox",
                            FixCommands.SetPublishDelivery,
                            ("nodeId", op.Node.Id),
                            ("operationId", op.Operation.Id),
                            ("stepIndex", s.ToString(CultureInfo.InvariantCulture)),
                            ("delivery", "transactional-outbox")));
                }
            }
        }
    }
}

internal sealed class IdempotentConsumerRule() : ValidationRule(
    "CAS-P002",
    "Non-idempotent consumer",
    RuleScope.Practice,
    IssueSeverity.Warning,
    "At-least-once delivery redelivers messages after timeouts and crashes. Without an inbox of processed message ids, a consumer applies the same message more than once.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        for (int e = 0; e < context.Document.Edges.Count; e++)
        {
            if (context.Document.Edges[e] is not ConsumeEdge consume)
            {
                continue;
            }

            report.Applies();
            if (consume.Spec.Idempotency == ConsumerIdempotency.None)
            {
                report.AddForEdge(
                    $"{context.EdgeLabel(consume)} has no inbox, so redelivered messages are processed again.",
                    consume.Id,
                    $"{ValidationContext.EdgePath(e)}/spec/idempotency",
                    RuleReport.Fix("Enable inbox", FixCommands.SetConsumeIdempotency, ("edgeId", consume.Id), ("idempotency", "inbox")));
            }
        }
    }
}

internal sealed class DeadLetterRule() : ValidationRule(
    "CAS-P003",
    "Missing dead-letter queue",
    RuleScope.Practice,
    IssueSeverity.Warning,
    "A message that keeps failing is either redelivered forever or dropped. A dead-letter queue keeps it for inspection once it reaches its delivery limit.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        for (int n = 0; n < context.Document.Nodes.Count; n++)
        {
            if (context.Document.Nodes[n] is not BrokerNode broker)
            {
                continue;
            }

            for (int c = 0; c < broker.Spec.Channels.Count; c++)
            {
                Channel channel = broker.Spec.Channels[c];
                report.Applies();
                if (!channel.DeadLetter)
                {
                    report.AddForNode(
                        Invariant($"Channel {channel.Name} on {broker.Name} drops messages after {channel.MaxDeliveries} failed deliveries."),
                        broker.Id,
                        Invariant($"/nodes/{n}/spec/channels/{c}/deadLetter"),
                        RuleReport.Fix("Enable dead-letter queue", FixCommands.SetChannelDeadLetter, ("nodeId", broker.Id), ("channelId", channel.Id), ("deadLetter", "true")));
                }
            }
        }
    }
}

internal sealed class RetryPolicyRule() : ValidationRule(
    "CAS-P004",
    "Unsafe retry policy",
    RuleScope.Practice,
    IssueSeverity.Warning,
    "Retries that all wait the same fixed time arrive together in waves that keep a struggling dependency down; waiting longer after each attempt, with some randomness, spreads them out. More than 5 attempts multiply the load during an outage.")
{
    public const int MaxRecommendedAttempts = 5;

    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        for (int n = 0; n < context.Document.Nodes.Count; n++)
        {
            Node node = context.Document.Nodes[n];
            if (ValidationContext.ResilienceOf(node) is not { Retry.Enabled: true } resilience)
            {
                continue;
            }

            report.Applies();
            RetryPolicy retry = resilience.Retry;
            var problems = new List<string>();
            if (retry.Backoff != RetryBackoff.Exponential)
            {
                problems.Add("uses fixed backoff");
            }

            if (!retry.Jitter)
            {
                problems.Add("has no jitter");
            }

            if (retry.MaxAttempts > MaxRecommendedAttempts)
            {
                problems.Add(Invariant($"makes up to {retry.MaxAttempts} attempts"));
            }

            if (problems.Count > 0)
            {
                report.AddForNode(
                    $"The retry policy of {node.Name} {string.Join(", ", problems)}.",
                    node.Id,
                    Invariant($"/nodes/{n}/spec/resilience/retry"),
                    RuleReport.Fix("Apply recommended retry policy", FixCommands.ApplyRecommendedRetry, ("nodeId", node.Id)));
            }
        }
    }
}

internal sealed class TimeoutBudgetRule() : ValidationRule(
    "CAS-P005",
    "Missing or inverted timeout",
    RuleScope.Practice,
    IssueSeverity.Warning,
    "Every synchronous call needs a timeout, and a callee's outbound timeouts must be shorter than the timeout its caller applies; otherwise the caller gives up while the callee still waits, and the work is wasted.")
{
    /// <summary>Timeout suggested for a gateway route when the target makes no calls of its own.</summary>
    public const int DefaultRouteTimeoutMs = 3000;

    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        CascadeDocument doc = context.Document;
        for (int e = 0; e < doc.Edges.Count; e++)
        {
            if (doc.Edges[e] is not HttpEdge edge || context.FindNode(edge.Source.NodeId) is not { } source || source is not (GatewayNode or ServiceNode or WorkerNode))
            {
                continue;
            }

            report.Applies();
            string path = $"{ValidationContext.EdgePath(e)}/spec/timeoutMs";
            int? timeout = context.EffectiveTimeoutMs(edge);
            if (timeout is null)
            {
                int suggested = Math.Max(DefaultRouteTimeoutMs, 2 * MaxOutboundTimeout(context, edge.Target.NodeId));
                report.AddForEdge(
                    $"{context.EdgeLabel(edge)} has no timeout, so a slow {context.FindNode(edge.Target.NodeId)?.Name ?? "target"} holds {source.Name}'s requests indefinitely.",
                    edge.Id,
                    path,
                    RuleReport.Fix(Invariant($"Set a {suggested} ms timeout"), FixCommands.SetEdgeTimeout, ("edgeId", edge.Id), ("timeoutMs", suggested.ToString(CultureInfo.InvariantCulture))));
                continue;
            }

            // The tightest budget any caller gives this edge's source node.
            HttpEdge? tightest = null;
            foreach (int i in context.IncomingEdges(edge.Source.NodeId))
            {
                if (doc.Edges[i] is HttpEdge inbound && context.EffectiveTimeoutMs(inbound) is { } budget
                    && (tightest is null || budget < context.EffectiveTimeoutMs(tightest)))
                {
                    tightest = inbound;
                }
            }

            if (tightest is not null && context.EffectiveTimeoutMs(tightest) is { } callerBudget && timeout >= callerBudget)
            {
                int suggested = Math.Max(1, callerBudget / 2);
                report.AddForEdge(
                    Invariant($"{context.EdgeLabel(edge)} waits up to {timeout} ms, but {context.EdgeLabel(tightest)} gives up after {callerBudget} ms."),
                    edge.Id,
                    path,
                    RuleReport.Fix(Invariant($"Set a {suggested} ms timeout"), FixCommands.SetEdgeTimeout, ("edgeId", edge.Id), ("timeoutMs", suggested.ToString(CultureInfo.InvariantCulture))));
            }
        }
    }

    private static int MaxOutboundTimeout(ValidationContext context, string nodeId)
    {
        int max = 0;
        foreach (int e in context.OutgoingEdges(nodeId))
        {
            if (context.Document.Edges[e] is HttpEdge http && context.EffectiveTimeoutMs(http) is { } timeout)
            {
                max = Math.Max(max, timeout);
            }
        }

        return max;
    }
}

internal sealed class RetryAmplificationRule() : ValidationRule(
    "CAS-P006",
    "Retry amplification",
    RuleScope.Practice,
    IssueSeverity.Warning,
    "When two layers of a synchronous chain both retry, attempts multiply: 3 retries at each of two layers send up to 9 requests to the deepest dependency during an outage. Retry at one layer only.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        var reported = new HashSet<(string, string)>();
        foreach (OperationRef caller in context.Operations)
        {
            for (int s = 0; s < caller.Operation.Steps.Count; s++)
            {
                if (caller.Operation.Steps[s] is not CallStep call
                    || context.CalledOperation(caller, call) is not { } callee
                    || !callee.Operation.Steps.Any(step => step is CallStep))
                {
                    continue;
                }

                report.Applies();
                bool callerRetries = ValidationContext.ResilienceOf(caller.Node) is { Retry.Enabled: true };
                bool calleeRetries = ValidationContext.ResilienceOf(callee.Node) is { Retry.Enabled: true };
                if (callerRetries && calleeRetries && reported.Add((caller.Node.Id, callee.Node.Id)))
                {
                    report.AddForNode(
                        $"Both {caller.Node.Name} and {callee.Node.Name} retry along {caller.DisplayName} → {callee.DisplayName}, multiplying attempts against {callee.Node.Name}'s dependencies.",
                        caller.Node.Id,
                        Invariant($"{caller.Path}/steps/{s}"),
                        RuleReport.Fix($"Disable retries on {caller.Node.Name}", FixCommands.SetRetryEnabled, ("nodeId", caller.Node.Id), ("enabled", "false")));
                }
            }
        }
    }
}

internal sealed class ExternalBreakerRule() : ValidationRule(
    "CAS-P007",
    "No circuit breaker on external call",
    RuleScope.Practice,
    IssueSeverity.Warning,
    "Third-party APIs fail outside your control. Without a circuit breaker, every request keeps waiting on a dependency that is known to be down.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        for (int n = 0; n < context.Document.Nodes.Count; n++)
        {
            Node node = context.Document.Nodes[n];
            if (ValidationContext.ResilienceOf(node) is not { } resilience)
            {
                continue;
            }

            Edge? external = context.OutgoingEdges(node.Id)
                .Select(e => context.Document.Edges[e])
                .FirstOrDefault(e => e is HttpEdge http && context.FindNode(http.Target.NodeId) is ExternalNode);
            if (external is null)
            {
                continue;
            }

            report.Applies();
            if (!resilience.CircuitBreaker.Enabled)
            {
                report.AddForNode(
                    $"{node.Name} calls {context.FindNode(ValidationContext.TargetNodeId(external))!.Name} without a circuit breaker.",
                    node.Id,
                    Invariant($"/nodes/{n}/spec/resilience/circuitBreaker/enabled"),
                    RuleReport.Fix("Enable circuit breaker", FixCommands.SetCircuitBreakerEnabled, ("nodeId", node.Id), ("enabled", "true")));
            }
        }
    }
}

internal sealed class SharedDatabaseRule() : ValidationRule(
    "CAS-P008",
    "Shared database",
    RuleScope.Practice,
    IssueSeverity.Warning,
    "A database used by more than one component couples their schemas and deployments. Give each component its own database, or expose the data through the owning service.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        for (int n = 0; n < context.Document.Nodes.Count; n++)
        {
            if (context.Document.Nodes[n] is not DatabaseNode database)
            {
                continue;
            }

            var owners = new List<string>();
            foreach (int e in context.IncomingEdges(database.Id))
            {
                if (context.Document.Edges[e] is PersistenceEdge persistence && !owners.Contains(persistence.Source.NodeId))
                {
                    owners.Add(persistence.Source.NodeId);
                }
            }

            if (owners.Count == 0)
            {
                continue;
            }

            report.Applies();
            if (owners.Count > 1)
            {
                string names = string.Join(", ", owners.Select(id => context.FindNode(id)?.Name ?? id));
                report.AddForNode($"{database.Name} is used by {names}.", database.Id, ValidationContext.NodePath(n));
            }
        }
    }
}

internal sealed class DeepSyncChainRule() : ValidationRule(
    "CAS-P009",
    "Deep synchronous chain",
    RuleScope.Practice,
    IssueSeverity.Warning,
    "Each synchronous hop adds latency and multiplies the chance of failure. Chains deeper than 3 calls, or operations calling more than 5 dependencies, are better split with asynchronous messaging.")
{
    public const int MaxDepth = 3;
    public const int MaxFanOut = 5;

    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        var depth = new Dictionary<OperationRef, int>(ReferenceEqualityComparer.Instance);
        var called = new HashSet<OperationRef>(ReferenceEqualityComparer.Instance);
        foreach (OperationRef op in context.Operations)
        {
            foreach (OperationStep step in op.Operation.Steps)
            {
                if (step is CallStep call && context.CalledOperation(op, call) is { } callee)
                {
                    called.Add(callee);
                }
            }
        }

        foreach (OperationRef op in context.Operations)
        {
            int calls = op.Operation.Steps.Count(s => s is CallStep);
            if (calls == 0)
            {
                continue;
            }

            report.Applies();
            if (calls > MaxFanOut)
            {
                report.AddForNode(Invariant($"{op.DisplayName} makes {calls} synchronous calls per request."), op.Node.Id, op.Path);
            }

            int chain = Depth(context, op, depth, []);
            if (!called.Contains(op) && chain > MaxDepth)
            {
                report.AddForNode(Invariant($"{op.DisplayName} starts a chain of {chain} synchronous calls."), op.Node.Id, op.Path);
            }
        }
    }

    // Longest chain of call hops starting at op, memoized. Operations on the current path count as
    // depth 0, so a cycle (reported by its own rule) cannot recurse forever.
    private static int Depth(ValidationContext context, OperationRef op, Dictionary<OperationRef, int> memo, HashSet<OperationRef> path)
    {
        if (memo.TryGetValue(op, out int known))
        {
            return known;
        }

        if (!path.Add(op))
        {
            return 0;
        }

        int deepest = 0;
        foreach (OperationStep step in op.Operation.Steps)
        {
            if (step is CallStep call)
            {
                int below = context.CalledOperation(op, call) is { } callee ? Depth(context, callee, memo, path) : 0;
                deepest = Math.Max(deepest, 1 + below);
            }
        }

        path.Remove(op);
        memo[op] = deepest;
        return deepest;
    }
}

internal sealed class SinglePointOfFailureRule() : ValidationRule(
    "CAS-P010",
    "Single point of failure",
    RuleScope.Practice,
    IssueSeverity.Warning,
    "A service on a user-facing path with one replica takes the path down whenever it restarts or crashes.")
{
    public const int RecommendedReplicas = 2;

    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        CascadeDocument doc = context.Document;
        var userFacing = new HashSet<string>(StringComparer.Ordinal);
        var queue = new Queue<string>();
        foreach (Node source in doc.Nodes.Where(n => n is TrafficSourceNode))
        {
            queue.Enqueue(source.Id);
        }

        while (queue.Count > 0)
        {
            foreach (int e in context.OutgoingEdges(queue.Dequeue()))
            {
                if (doc.Edges[e] is HttpEdge http && userFacing.Add(http.Target.NodeId))
                {
                    queue.Enqueue(http.Target.NodeId);
                }
            }
        }

        for (int n = 0; n < doc.Nodes.Count; n++)
        {
            if (doc.Nodes[n] is not ServiceNode service || !userFacing.Contains(service.Id))
            {
                continue;
            }

            report.Applies();
            if (service.Spec.Replicas < RecommendedReplicas)
            {
                report.AddForNode(
                    $"{service.Name} serves user requests with a single replica.",
                    service.Id,
                    Invariant($"/nodes/{n}/spec/replicas"),
                    RuleReport.Fix(Invariant($"Use {RecommendedReplicas} replicas"), FixCommands.SetReplicas, ("nodeId", service.Id), ("replicas", RecommendedReplicas.ToString(CultureInfo.InvariantCulture))));
            }
        }
    }
}

internal sealed class UnboundedQueueRule() : ValidationRule(
    "CAS-P011",
    "Unbounded queue",
    RuleScope.Practice,
    IssueSeverity.Warning,
    "A queue set to the largest size allowed effectively never fills, so under overload it keeps growing until memory runs out instead of turning work away. Give queues a realistic size and decide what happens when they are full.")
{
    /// <summary>Service queue capacities at or above this are treated as unbounded (the schema maximum).</summary>
    public const int UnboundedServiceQueue = 100_000;

    /// <summary>Channel capacities at or above this are treated as unbounded (the schema maximum).</summary>
    public const int UnboundedChannel = 1_000_000;

    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        for (int n = 0; n < context.Document.Nodes.Count; n++)
        {
            Node node = context.Document.Nodes[n];
            if (node is ServiceNode service)
            {
                report.Applies();
                if (service.Spec.QueueCapacity >= UnboundedServiceQueue)
                {
                    report.AddForNode(
                        Invariant($"{service.Name} queues up to {service.Spec.QueueCapacity} requests per replica."),
                        service.Id,
                        Invariant($"/nodes/{n}/spec/queueCapacity"),
                        RuleReport.Fix("Bound the queue to 1,000", FixCommands.SetQueueCapacity, ("nodeId", service.Id), ("queueCapacity", "1000")));
                }
            }
            else if (node is BrokerNode broker)
            {
                for (int c = 0; c < broker.Spec.Channels.Count; c++)
                {
                    Channel channel = broker.Spec.Channels[c];
                    report.Applies();
                    if (channel.Capacity >= UnboundedChannel)
                    {
                        report.AddForNode(
                            Invariant($"Channel {channel.Name} on {broker.Name} holds up to {channel.Capacity} messages."),
                            broker.Id,
                            Invariant($"/nodes/{n}/spec/channels/{c}/capacity"),
                            RuleReport.Fix("Bound the channel to 10,000", FixCommands.SetChannelCapacity, ("nodeId", broker.Id), ("channelId", channel.Id), ("capacity", "10000")));
                    }
                }
            }
        }
    }
}

internal sealed class ContractMismatchRule() : ValidationRule(
    "CAS-P012",
    "Message contract mismatch",
    RuleScope.Practice,
    IssueSeverity.Warning,
    "Consumers must expect the contract, and the version, that publishers send on a channel. Change a message contract by publishing a new version alongside the old one until every consumer has moved.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        CascadeDocument doc = context.Document;
        foreach (Node node in doc.Nodes)
        {
            if (node is not BrokerNode broker)
            {
                continue;
            }

            foreach (Channel channel in broker.Spec.Channels)
            {
                var published = new HashSet<string>(StringComparer.Ordinal);
                foreach (OperationRef op in context.Operations)
                {
                    foreach (OperationStep step in op.Operation.Steps)
                    {
                        if (step is PublishStep publish && context.FindEdge(publish.EdgeId) is PublishEdge edge
                            && edge.Target.NodeId == broker.Id && edge.Target.ChannelId == channel.Id)
                        {
                            published.Add(publish.ContractId);
                        }
                    }
                }

                foreach (OperationRef op in context.Operations)
                {
                    if (op.Operation.Trigger is not MessageTrigger trigger
                        || context.FindEdge(trigger.EdgeId) is not ConsumeEdge consume
                        || consume.Source.NodeId != broker.Id || consume.Source.ChannelId != channel.Id
                        || published.Count == 0)
                    {
                        continue;
                    }

                    report.Applies();
                    if (!published.Contains(trigger.ContractId))
                    {
                        string expected = Describe(context, trigger.ContractId);
                        string sent = string.Join(", ", published.Order(StringComparer.Ordinal).Select(id => Describe(context, id)));
                        report.AddForNode(
                            $"{op.DisplayName} expects {expected} on {channel.Name}, but publishers send {sent}.",
                            op.Node.Id,
                            $"{op.Path}/trigger/contractId");
                    }
                }
            }
        }
    }

    private static string Describe(ValidationContext context, string contractId) =>
        context.FindContract(contractId) is { } contract ? Invariant($"{contract.Name} v{contract.Version}") : contractId;
}

internal sealed class CacheTtlRule() : ValidationRule(
    "CAS-P013",
    "Cache entries live too long",
    RuleScope.Practice,
    IssueSeverity.Warning,
    "Cached data diverges from its source of truth until it expires. TTLs beyond a day serve stale data for long after a change.")
{
    public const int MaxRecommendedTtlMs = 86_400_000;
    public const int SuggestedTtlMs = 300_000;

    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        for (int n = 0; n < context.Document.Nodes.Count; n++)
        {
            if (context.Document.Nodes[n] is not CacheNode cache)
            {
                continue;
            }

            report.Applies();
            if (cache.Spec.TtlMs > MaxRecommendedTtlMs)
            {
                report.AddForNode(
                    Invariant($"{cache.Name} keeps entries for {cache.Spec.TtlMs / 3_600_000.0:0.#} hours."),
                    cache.Id,
                    Invariant($"/nodes/{n}/spec/ttlMs"),
                    RuleReport.Fix("Use a 5 minute TTL", FixCommands.SetCacheTtl, ("nodeId", cache.Id), ("ttlMs", SuggestedTtlMs.ToString(CultureInfo.InvariantCulture))));
            }
        }
    }
}
