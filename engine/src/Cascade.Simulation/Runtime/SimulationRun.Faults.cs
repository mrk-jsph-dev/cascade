using Cascade.Model;
using Cascade.Simulation.Kernel;

namespace Cascade.Simulation.Runtime;

// Injected faults. Each target keeps the list of its active faults, and its effective parameters
// are recomputed from that list whenever a fault starts or ends, so overlapping faults combine
// predictably: added latencies sum, error rates take the highest, slowdowns multiply, and a
// component stays down while any crash fault on it is active.
public sealed partial class SimulationRun
{
    private void StartFault(long now, int index)
    {
        ScheduledFault fault = _faults[index];
        if (fault.Node >= 0)
        {
            NodeState node = _nodes[fault.Node];
            bool wasUp = node.Up;
            node.ActiveFaults.Add(index);
            Recompute(node);
            Emit(now, EventKind.FaultActivated, node.Index, -1, -1, index, (int)fault.Kind);
            if (wasUp && !node.Up)
            {
                Crash(now, node);
            }
        }
        else
        {
            EdgeState edge = _edges[fault.Edge];
            edge.ActiveFaults.Add(index);
            Recompute(edge);
            Emit(now, EventKind.FaultActivated, edge.Source, edge.Index, -1, index, (int)fault.Kind);
        }
    }

    private void EndFault(long now, int index)
    {
        ScheduledFault fault = _faults[index];
        if (fault.Node >= 0)
        {
            NodeState node = _nodes[fault.Node];
            bool wasUp = node.Up;
            node.ActiveFaults.Remove(index);
            Recompute(node);
            Emit(now, EventKind.FaultRecovered, node.Index, -1, -1, index, (int)fault.Kind);
            if (!wasUp && node.Up)
            {
                Recover(now, node);
            }
        }
        else
        {
            EdgeState edge = _edges[fault.Edge];
            edge.ActiveFaults.Remove(index);
            Recompute(edge);
            Emit(now, EventKind.FaultRecovered, edge.Source, edge.Index, -1, index, (int)fault.Kind);
            if (edge.PartitionCount == 0 && edge.Channel >= 0 && edge.Model is ConsumeEdge)
            {
                // Messages held back by the partition can flow to this consumer again.
                NodeState broker = _nodes[edge.Source];
                foreach (Subscription subscription in broker.Channels[edge.Channel].Subscriptions)
                {
                    TryDispatch(now, subscription);
                }
            }
        }
    }

    private void Recompute(NodeState node)
    {
        int crashes = 0;
        long added = 0;
        double error = -1;
        double slowdown = 1;
        long brokerDelay = 0;
        foreach (int index in node.ActiveFaults)
        {
            switch (_faults[index].Model)
            {
                case CrashFault:
                    crashes++;
                    break;
                case LatencyFault latency:
                    added += latency.AddedUs;
                    break;
                case ErrorRateFault rate:
                    error = Math.Max(error, rate.Probability);
                    break;
                case DatabaseSlowdownFault slow:
                    slowdown *= slow.Factor;
                    break;
                case BrokerDelayFault delay:
                    brokerDelay += delay.AddedUs;
                    break;
            }
        }

        node.CrashCount = crashes;
        node.AddedLatencyMicros = added;
        node.ErrorOverride = error;
        node.Slowdown = slowdown;
        node.BrokerDelayMicros = brokerDelay;
    }

    private void Recompute(EdgeState edge)
    {
        int partitions = 0;
        long added = 0;
        double error = -1;
        foreach (int index in edge.ActiveFaults)
        {
            switch (_faults[index].Model)
            {
                case PartitionFault:
                    partitions++;
                    break;
                case LatencyFault latency:
                    added += latency.AddedUs;
                    break;
                case ErrorRateFault rate:
                    error = Math.Max(error, rate.Probability);
                    break;
            }
        }

        edge.PartitionCount = partitions;
        edge.AddedLatencyMicros = added;
        edge.ErrorOverride = error;
    }

    private void Crash(long now, NodeState node)
    {
        node.Epoch++;
        switch (node.Role)
        {
            case NodeRole.Service:
            case NodeRole.Worker:
                CrashWorkers(now, node);
                break;
            case NodeRole.Gateway:
                node.Metrics.InFlight = 0;
                break;
            case NodeRole.Database:
                // Connections are reset: queued queries fail now, running ones when they finish.
                foreach (EdgeState edge in _edges)
                {
                    if (edge.Target != node.Index || edge.Pool is not { } pool)
                    {
                        continue;
                    }

                    pool.InUse = 0;
                    while (pool.Waiting.TryDequeue(out (Call Call, int Token) waiting))
                    {
                        node.Metrics.Fail();
                        Respond(now, waiting.Call, waiting.Token, FailureReason.Unavailable);
                    }
                }

                node.Metrics.Busy.Set(now, 0);
                node.Metrics.Queue.Set(now, 0);
                break;
        }
    }

    private void Recover(long now, NodeState node)
    {
        switch (node.Role)
        {
            case NodeRole.Service:
            case NodeRole.Worker:
                EnsureOutboxPoll(now, node);
                PullMessages(now, node);
                break;
            case NodeRole.Broker:
                foreach (ChannelState channel in node.Channels)
                {
                    foreach (Subscription subscription in channel.Subscriptions)
                    {
                        TryDispatch(now, subscription);
                    }
                }

                break;
        }
    }
}
