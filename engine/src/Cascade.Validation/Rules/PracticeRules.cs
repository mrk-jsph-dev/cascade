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
