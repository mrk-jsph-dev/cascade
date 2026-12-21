using Cascade.Model;
using Cascade.Simulation.Kernel;

namespace Cascade.Simulation.Runtime;

// Resolves the document into index-based run-time state. Ids are looked up through dictionaries
// only here; every collection the run iterates is built in document order.
public sealed partial class SimulationRun
{
    private readonly Dictionary<string, int> _nodeIndex = new(StringComparer.Ordinal);

    private NodeState[] CompileNodes(CascadeDocument document, uint seed)
    {
        var nodes = new NodeState[document.Nodes.Count];
        for (int i = 0; i < nodes.Length; i++)
        {
            Node model = document.Nodes[i];
            if (!_nodeIndex.TryAdd(model.Id, i))
            {
                throw new SimulationSetupException($"The component id \"{model.Id}\" is used twice.");
            }

            var node = new NodeState
            {
                Index = i,
                Model = model,
                Role = RoleOf(model),
                Random = Pcg32.ForEntity(seed, "node:" + model.Id),
            };

            switch (model)
            {
                case GatewayNode g:
                    node.Latency = SampledDistribution.From(g.Sim.Latency);
                    node.RateLimit = g.Spec.RateLimit is { } limit ? new TokenBucket(limit.PermitsPerSecond, limit.Burst) : null;
                    break;
                case ServiceNode s:
                    ConfigureWorkers(node, s.Spec.Replicas, s.Spec.Concurrency, s.Spec.QueueCapacity, s.Spec.Resilience, s.Sim);
                    break;
                case WorkerNode w:
                    // Workers have no HTTP interface; messages wait in the broker until a worker is free.
                    ConfigureWorkers(node, w.Spec.Replicas, w.Spec.Concurrency, 0, w.Spec.Resilience, w.Sim);
                    break;
                case BrokerNode b:
                    node.Latency = SampledDistribution.From(b.Sim.DeliveryLatency);
                    node.Channels = new ChannelState[b.Spec.Channels.Count];
                    for (int c = 0; c < node.Channels.Length; c++)
                    {
                        node.Channels[c] = new ChannelState { Index = c, Model = b.Spec.Channels[c] };
                    }

                    break;
                case DatabaseNode d:
                    node.Latency = SampledDistribution.From(d.Sim.ReadLatency);
                    node.WriteLatency = SampledDistribution.From(d.Sim.WriteLatency);
                    break;
                case CacheNode c:
                    node.Latency = SampledDistribution.From(c.Sim.Latency);
                    node.HitProbability = c.Sim.HitProbability;
                    break;
                case ExternalNode x:
                    node.Latency = SampledDistribution.From(x.Sim.Latency);
                    node.ErrorProbability = x.Sim.ErrorProbability;
                    break;
            }

            nodes[i] = node;
        }

        return nodes;
    }

    private static void ConfigureWorkers(NodeState node, int replicas, int concurrency, int queueCapacity, ResiliencePolicy resilience, ProcessingSim sim)
    {
        node.Replicas = new Replica[replicas];
        for (int r = 0; r < replicas; r++)
        {
            node.Replicas[r] = new Replica();
        }

        node.Concurrency = concurrency;
        node.QueueCapacity = queueCapacity;
        node.Resilience = resilience;
        node.Latency = SampledDistribution.From(sim.ProcessingTime);
        node.ErrorProbability = sim.ErrorProbability;
        node.Metrics.Capacity = replicas * concurrency;
    }

    // A draft connection has no meaning to simulate, and a uses relationship involves a component
    // that is described rather than simulated. It still gets an edge state, so edge indices
    // (used by event records and per-edge metrics) stay equal to document positions, but no
    // operation step, route or fault can use it: those all require a specific edge kind.
    private static readonly EdgeSim DraftEdgeSim = new();

    private EdgeState[] CompileEdges(CascadeDocument document, NodeState[] nodes, uint seed)
    {
        var edges = new EdgeState[document.Edges.Count];
        for (int i = 0; i < edges.Length; i++)
        {
            Edge model = document.Edges[i];
            (string source, string target, string? channelId, EdgeSim sim, int? timeout) = model switch
            {
                HttpEdge h => (h.Source.NodeId, h.Target.NodeId, (string?)null, h.Sim, h.Spec.TimeoutMs),
                PublishEdge p => (p.Source.NodeId, p.Target.NodeId, p.Target.ChannelId, p.Sim, (int?)null),
                ConsumeEdge c => (c.Source.NodeId, c.Target.NodeId, c.Source.ChannelId, c.Sim, (int?)null),
                PersistenceEdge p => (p.Source.NodeId, p.Target.NodeId, (string?)null, p.Sim, (int?)null),
                CacheEdge c => (c.Source.NodeId, c.Target.NodeId, (string?)null, c.Sim, (int?)null),
                DraftEdge d => (d.Source.NodeId, d.Target.NodeId, (string?)null, DraftEdgeSim, (int?)null),
                UsesEdge u => (u.Source.NodeId, u.Target.NodeId, (string?)null, DraftEdgeSim, (int?)null),
                _ => throw new SimulationSetupException($"Connection \"{model.Id}\" has an unknown kind."),
            };

            NodeState from = nodes[IndexOfNode(source, model.Id)];
            NodeState to = nodes[IndexOfNode(target, model.Id)];
            int channel = -1;
            if (channelId is not null)
            {
                NodeState broker = model is PublishEdge ? to : from;
                channel = Array.FindIndex(broker.Channels, c => c.Model.Id == channelId);
                if (channel < 0)
                {
                    throw new SimulationSetupException($"Connection \"{model.Id}\" refers to a channel that {broker.Name} does not have.");
                }
            }

            var edge = new EdgeState
            {
                Index = i,
                Model = model,
                Source = from.Index,
                Target = to.Index,
                Channel = channel,
                Random = Pcg32.ForEntity(seed, "edge:" + model.Id),
                Network = SampledDistribution.From(sim.NetworkLatency),
                DropProbability = sim.DropProbability ?? 0,
                TimeoutMs = timeout,
            };

            if (model is HttpEdge && from.Resilience?.CircuitBreaker is { Enabled: true } breaker)
            {
                edge.Breaker = new CircuitBreaker(breaker);
            }

            if (model is PersistenceEdge && to.Model is DatabaseNode database)
            {
                // The pool size is per owning replica.
                edge.Pool = new ConnectionPool(database.Spec.PoolSize * Math.Max(1, from.Replicas.Length));
                to.Metrics.Capacity += edge.Pool.Size;
            }

            edges[i] = edge;
        }

        return edges;
    }

    private void CompileOperations()
    {
        var edgeIndex = new Dictionary<string, int>(StringComparer.Ordinal);
        for (int i = 0; i < _edges.Length; i++)
        {
            edgeIndex.TryAdd(_edges[i].Model.Id, i);
        }

        foreach (NodeState node in _nodes)
        {
            IReadOnlyList<Operation> operations = node.Model switch
            {
                ServiceNode s => s.Spec.Operations,
                WorkerNode w => w.Spec.Operations,
                _ => [],
            };

            node.Operations = new OperationPlan[operations.Count];
            for (int o = 0; o < operations.Count; o++)
            {
                Operation operation = operations[o];
                var steps = new StepPlan[operation.Steps.Count];
                for (int s = 0; s < steps.Length; s++)
                {
                    steps[s] = CompileStep(node, operation, operation.Steps, s, edgeIndex);
                }

                node.Operations[o] = new OperationPlan(o, operation, operation.Trigger is HttpTrigger, steps);
            }
        }
    }

    private StepPlan CompileStep(NodeState node, Operation operation, IReadOnlyList<OperationStep> all, int index, Dictionary<string, int> edgeIndex)
    {
        OperationStep step = all[index];
        if (!edgeIndex.TryGetValue(step.EdgeId, out int e) || _edges[e].Source != node.Index)
        {
            throw StepError(node, operation, index, "uses a connection that does not start at this component");
        }

        EdgeState edge = _edges[e];
        switch (step)
        {
            case CallStep call when edge.Model is HttpEdge:
                NodeState target = _nodes[edge.Target];
                int targetOperation = -1;
                if (target.Role is NodeRole.Service or NodeRole.Worker)
                {
                    IReadOnlyList<Operation> targetOps = target.Model is ServiceNode ts ? ts.Spec.Operations : [];
                    targetOperation = call.OperationId is { } id
                        ? IndexWhere(targetOps, o => o.Id == id)
                        : IndexWhere(targetOps, o => o.Trigger is HttpTrigger);
                }

                return new StepPlan(StepKind.Call, e, false, targetOperation, index + 1);
            case QueryStep query when edge.Model is PersistenceEdge:
                return new StepPlan(StepKind.Query, e, query.Mode == QueryMode.Write, -1, index + 1);
            case CacheGetStep when edge.Model is CacheEdge:
                // A hit skips the modelled cache-aside path: everything up to and including the next
                // cache write on the same connection. Without such a write a hit changes nothing.
                int skipTo = index + 1;
                for (int i = index + 1; i < all.Count; i++)
                {
                    if (all[i] is CacheSetStep && all[i].EdgeId == step.EdgeId)
                    {
                        skipTo = i + 1;
                        break;
                    }
                }

                return new StepPlan(StepKind.CacheGet, e, false, -1, skipTo);
            case CacheSetStep when edge.Model is CacheEdge:
                return new StepPlan(StepKind.CacheSet, e, true, -1, index + 1);
            case PublishStep publish when edge.Model is PublishEdge:
                return new StepPlan(publish.Delivery == PublishDelivery.TransactionalOutbox ? StepKind.OutboxPublish : StepKind.Publish, e, false, -1, index + 1);
            default:
                throw StepError(node, operation, index, "does not match the kind of its connection");
        }
    }

    private static SimulationSetupException StepError(NodeState node, Operation operation, int index, string problem) =>
        new($"Step {index + 1} of {node.Name}.{operation.Name} {problem}.");

    private void CompileBrokers()
    {
        foreach (NodeState broker in _nodes)
        {
            foreach (ChannelState channel in broker.Channels)
            {
                // A queue has one shared subscription even before anyone consumes it, so messages
                // accumulate; a topic gets a subscription per consumer and discards messages without one.
                if (channel.Model.Type == ChannelType.Queue)
                {
                    channel.Subscriptions.Add(new Subscription { Broker = broker, Channel = channel });
                }
            }
        }

        foreach (EdgeState edge in _edges)
        {
            if (edge.Model is not ConsumeEdge consume)
            {
                continue;
            }

            NodeState broker = _nodes[edge.Source];
            NodeState consumer = _nodes[edge.Target];
            ChannelState channel = broker.Channels[edge.Channel];
            OperationPlan? handler = Array.Find(consumer.Operations, o => o.Model.Trigger is MessageTrigger m && m.EdgeId == consume.Id);
            Subscription subscription;
            if (channel.Model.Type == ChannelType.Queue)
            {
                subscription = channel.Subscriptions[0];
            }
            else
            {
                subscription = new Subscription { Broker = broker, Channel = channel };
                channel.Subscriptions.Add(subscription);
            }

            var binding = new ConsumerBinding
            {
                Edge = edge.Index,
                Node = consumer,
                Operation = handler,
                Inbox = consume.Spec.Idempotency == ConsumerIdempotency.Inbox,
                Subscription = subscription,
            };
            subscription.Consumers.Add(binding);
            consumer.Bindings.Add(binding);
        }
    }

    // Each gateway forwards a request over the first outgoing HTTP connection (in document order)
    // from which the destination service is reachable, directly or through further gateways.
    private void CompileRoutes()
    {
        foreach (NodeState gateway in _nodes)
        {
            if (gateway.Role != NodeRole.Gateway)
            {
                continue;
            }

            foreach (EdgeState edge in _edges)
            {
                if (edge.Source != gateway.Index || edge.Model is not HttpEdge)
                {
                    continue;
                }

                var visited = new HashSet<int> { gateway.Index };
                foreach (int destination in ReachableServices(edge.Target, visited))
                {
                    gateway.Routes.TryAdd(destination, edge.Index);
                }
            }
        }
    }

    private List<int> ReachableServices(int from, HashSet<int> visited)
    {
        var found = new List<int>();
        if (!visited.Add(from))
        {
            return found;
        }

        NodeState node = _nodes[from];
        if (node.Role != NodeRole.Gateway)
        {
            found.Add(from);
            return found;
        }

        foreach (EdgeState edge in _edges)
        {
            if (edge.Source == from && edge.Model is HttpEdge)
            {
                found.AddRange(ReachableServices(edge.Target, visited));
            }
        }

        return found;
    }

    private TrafficSourceProfile[] CompileTraffic()
    {
        foreach (NodeState source in _nodes)
        {
            if (source.Model is TrafficSourceNode traffic)
            {
                ResolveSourceTarget(source, traffic.Spec.OperationId);
            }
        }

        var profiles = new List<TrafficSourceProfile>();
        foreach (TrafficProfile profile in _scenario.Traffic)
        {
            if (!_nodeIndex.TryGetValue(profile.SourceNodeId, out int index) || _nodes[index].Role != NodeRole.TrafficSource)
            {
                throw new SimulationSetupException($"Traffic profile \"{profile.Id}\" is not attached to a traffic source.");
            }

            var schedule = new ArrivalSchedule(profile.Pattern, _duration, Pcg32.ForEntity(_scenario.Seed, "traffic:" + profile.Id));
            profiles.Add(new TrafficSourceProfile(_nodes[index], schedule));
        }

        return [.. profiles];
    }

    // Requests leave over the source's first HTTP connection. The requested operation is the
    // configured one if a reachable service has it, else the first HTTP operation reachable.
    private void ResolveSourceTarget(NodeState source, string? operationId)
    {
        EdgeState? edge = Array.Find(_edges, e => e.Source == source.Index && e.Model is HttpEdge);
        if (edge is null)
        {
            return;
        }

        source.SourceEdge = edge.Index;
        foreach (int destination in ReachableServices(edge.Target, [source.Index]))
        {
            NodeState service = _nodes[destination];
            int operation = operationId is null
                ? Array.FindIndex(service.Operations, o => o.IsHttp)
                : Array.FindIndex(service.Operations, o => o.IsHttp && o.Model.Id == operationId);
            if (operation >= 0)
            {
                source.SourceDestination = destination;
                source.SourceOperation = operation;
                return;
            }
        }
    }

    private ScheduledFault[] CompileFaults()
    {
        var faults = new ScheduledFault[_scenario.Faults.Count];
        var edgeIndex = new Dictionary<string, int>(StringComparer.Ordinal);
        for (int i = 0; i < _edges.Length; i++)
        {
            edgeIndex.TryAdd(_edges[i].Model.Id, i);
        }

        for (int i = 0; i < faults.Length; i++)
        {
            Fault fault = _scenario.Faults[i];
            (FaultKind kind, string? nodeId, string? edgeId, int start, int duration) = fault switch
            {
                CrashFault c => (FaultKind.Crash, c.NodeId, null, c.StartMs, c.DurationMs),
                LatencyFault l => (FaultKind.Latency, l.Target.NodeId, l.Target.EdgeId, l.StartMs, l.DurationMs),
                ErrorRateFault r => (FaultKind.ErrorRate, r.Target.NodeId, r.Target.EdgeId, r.StartMs, r.DurationMs),
                PartitionFault p => (FaultKind.Partition, null, p.EdgeId, p.StartMs, p.DurationMs),
                BrokerDelayFault b => (FaultKind.BrokerDelay, b.NodeId, null, b.StartMs, b.DurationMs),
                DatabaseSlowdownFault d => (FaultKind.DatabaseSlowdown, d.NodeId, null, d.StartMs, d.DurationMs),
                _ => throw new SimulationSetupException($"Fault \"{fault.Id}\" has an unknown type."),
            };

            int node = -1;
            int edge = -1;
            if (nodeId is not null && !_nodeIndex.TryGetValue(nodeId, out node))
            {
                throw new SimulationSetupException($"Fault \"{fault.Id}\" targets a component that does not exist.");
            }

            if (edgeId is not null && !edgeIndex.TryGetValue(edgeId, out edge))
            {
                throw new SimulationSetupException($"Fault \"{fault.Id}\" targets a connection that does not exist.");
            }

            faults[i] = new ScheduledFault(fault, kind, node, edge, start * 1000L, (start + (long)duration) * 1000L);
        }

        return faults;
    }

    private int IndexOfNode(string id, string edgeId) =>
        _nodeIndex.TryGetValue(id, out int index)
            ? index
            : throw new SimulationSetupException($"Connection \"{edgeId}\" refers to a component that does not exist.");

    private static int IndexWhere<T>(IReadOnlyList<T> items, Func<T, bool> predicate)
    {
        for (int i = 0; i < items.Count; i++)
        {
            if (predicate(items[i]))
            {
                return i;
            }
        }

        return -1;
    }

    private static NodeRole RoleOf(Node node) => node switch
    {
        TrafficSourceNode => NodeRole.TrafficSource,
        GatewayNode => NodeRole.Gateway,
        ServiceNode => NodeRole.Service,
        WorkerNode => NodeRole.Worker,
        BrokerNode => NodeRole.Broker,
        DatabaseNode => NodeRole.Database,
        CacheNode => NodeRole.Cache,
        ExternalNode => NodeRole.External,
        DescriptiveNode => NodeRole.Descriptive,
        _ => throw new SimulationSetupException($"Component \"{node.Id}\" has an unknown kind."),
    };
}
