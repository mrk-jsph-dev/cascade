using Cascade.Simulation.Kernel;

namespace Cascade.Simulation.Runtime;

// Services and workers.
//
// Each replica has `concurrency` workers and a bounded FIFO. A request goes to the next replica in
// round-robin order, starts if that replica has an idle worker, waits if its queue has room, and is
// rejected with 503 otherwise. An invocation first holds its worker for a sampled processing time,
// then fails with the component's error probability or runs its steps in order. The worker stays
// held while steps wait for downstream calls, retries and backoff (thread-per-request). A freed
// worker takes the oldest waiting request of its replica, else pulls a message from a subscription.
public sealed partial class SimulationRun
{
    private void ServiceReceive(long now, NodeState node, Call call, int token)
    {
        OperationPlan? operation = call.Destination == node.Index && call.Operation >= 0
            ? node.Operations[call.Operation]
            : Array.Find(node.Operations, o => o.IsHttp);
        node.Metrics.Arrive();
        Emit(now, EventKind.RequestReceived, node.Index, call.Edge, call.Correlation, operation?.Index ?? -1);
        if (operation is null || !operation.IsHttp)
        {
            Reject(now, node, call, token, FailureReason.NoRoute);
            return;
        }

        if (!node.Up)
        {
            Reject(now, node, call, token, FailureReason.Unavailable);
            return;
        }

        int r = node.NextReplica;
        node.NextReplica = (r + 1) % node.Replicas.Length;
        Replica replica = node.Replicas[r];
        var invocation = new Invocation
        {
            Node = node,
            Operation = operation,
            Correlation = call.Correlation,
            ReceivedAt = now,
            Inbound = call,
            InboundToken = token,
            Replica = r,
        };

        if (replica.Busy < node.Concurrency)
        {
            replica.Busy++;
            node.Metrics.Busy.Add(now, 1);
            StartInvocation(now, invocation);
        }
        else if (replica.Waiting.Count < node.QueueCapacity)
        {
            replica.Waiting.Enqueue(invocation);
            node.Metrics.Queue.Add(now, 1);
        }
        else
        {
            Reject(now, node, call, token, FailureReason.QueueFull);
        }
    }

    /// <summary>Starts an invocation on a worker that has already been counted as busy.</summary>
    private void StartInvocation(long now, Invocation invocation)
    {
        NodeState node = invocation.Node;
        invocation.ActiveSlot = node.Active.Count;
        node.Active.Add(invocation);
        node.Metrics.InFlight = node.Active.Count;
        Emit(now, EventKind.ProcessingStarted, node.Index, InboundEdge(invocation), invocation.Correlation, invocation.Operation.Index, invocation.Replica);
        long duration = node.Latency.Sample(node.Random) + node.AddedLatencyMicros;
        Schedule(now + duration, new PendingEvent(PendingKind.WorkDone, 0, 0, invocation));
    }

    private void OnWorkDone(long now, Invocation invocation)
    {
        if (invocation.Aborted)
        {
            return;
        }

        NodeState node = invocation.Node;
        if (node.Random.NextBernoulli(node.EffectiveErrorProbability))
        {
            FinishInvocation(now, invocation, FailureReason.Error);
            return;
        }

        invocation.Step = 0;
        AdvanceSteps(now, invocation);
    }

    private void AdvanceSteps(long now, Invocation invocation)
    {
        NodeState node = invocation.Node;
        StepPlan[] steps = invocation.Operation.Steps;
        while (invocation.Step < steps.Length)
        {
            StepPlan step = steps[invocation.Step];
            if (step.Kind == StepKind.OutboxPublish)
            {
                StoreInOutbox(now, invocation, step);
                invocation.Step++;
                continue;
            }

            EdgeState edge = _edges[step.Edge];
            bool http = step.Kind == StepKind.Call;
            long timeoutMs = http && edge.TimeoutMs is { } own ? own : node.Resilience?.TimeoutMs ?? DefaultClientTimeoutMs;
            var call = new Call
            {
                Kind = step.Kind switch
                {
                    StepKind.Call => CallKind.Http,
                    StepKind.Query => CallKind.Query,
                    StepKind.CacheGet => CallKind.CacheGet,
                    StepKind.CacheSet => CallKind.CacheSet,
                    _ => CallKind.Publish,
                },
                Edge = step.Edge,
                Owner = invocation,
                Caller = node.Index,
                Correlation = invocation.Correlation,
                TimeoutMicros = timeoutMs * 1000,
                Destination = http ? edge.Target : -1,
                Operation = step.TargetOperation,
                Write = step.Write,
                MessageId = step.Kind == StepKind.Publish ? _nextMessage++ : -1,
                Retry = http ? node.Resilience?.Retry : null,
                Breaker = http ? edge.Breaker : null,
            };
            StartAttempt(now, call);
            return;
        }

        FinishInvocation(now, invocation, FailureReason.None);
    }

    private void OnStepFinished(long now, Invocation invocation, Call call, FailureReason reason)
    {
        if (invocation.Aborted)
        {
            return;
        }

        StepPlan step = invocation.Operation.Steps[invocation.Step];
        switch (step.Kind)
        {
            case StepKind.CacheGet:
                // An unreachable cache behaves like a miss: the operation continues without it.
                invocation.Step = reason == FailureReason.None && call.CacheHit ? step.SkipTo : invocation.Step + 1;
                break;
            case StepKind.CacheSet:
                invocation.Step++;
                break;
            default:
                if (reason != FailureReason.None)
                {
                    FinishInvocation(now, invocation, FailureReason.Downstream);
                    return;
                }

                // A committed write is the handler's side effect: a redelivery of this message is
                // now a duplicate, whatever happens to the remaining steps.
                if (step.Kind == StepKind.Query && step.Write && invocation.Message is { Consumer: { } consumer } message)
                {
                    consumer.Processed.Add(message.MessageId);
                }

                invocation.Step++;
                break;
        }

        AdvanceSteps(now, invocation);
    }

    private void FinishInvocation(long now, Invocation invocation, FailureReason reason)
    {
        NodeState node = invocation.Node;
        RemoveActive(invocation);
        int edge = InboundEdge(invocation);
        if (reason == FailureReason.None)
        {
            long latency = now - invocation.ReceivedAt;
            node.Metrics.Complete(latency);
            Emit(now, EventKind.ProcessingCompleted, node.Index, edge, invocation.Correlation, invocation.Operation.Index, Clamp(latency));
        }
        else
        {
            node.Metrics.Fail();
            Emit(now, EventKind.ProcessingFailed, node.Index, edge, invocation.Correlation, invocation.Operation.Index, (int)reason);
        }

        if (invocation.Inbound is { } inbound)
        {
            Respond(now, inbound, invocation.InboundToken, reason);
        }
        else if (invocation.Message is { } message)
        {
            if (reason == FailureReason.None)
            {
                Ack(now, message);
            }
            else
            {
                Nack(now, message, reason);
            }
        }

        ReleaseWorker(now, node, invocation.Replica);
    }

    private static void RemoveActive(Invocation invocation)
    {
        List<Invocation> active = invocation.Node.Active;
        int slot = invocation.ActiveSlot;
        int last = active.Count - 1;
        if (slot != last)
        {
            active[slot] = active[last];
            active[slot].ActiveSlot = slot;
        }

        active.RemoveAt(last);
        invocation.ActiveSlot = -1;
        invocation.Node.Metrics.InFlight = active.Count;
    }

    private void ReleaseWorker(long now, NodeState node, int replicaIndex)
    {
        Replica replica = node.Replicas[replicaIndex];
        if (replica.Waiting.TryDequeue(out Invocation? next))
        {
            node.Metrics.Queue.Add(now, -1);
            StartInvocation(now, next);
            return;
        }

        replica.Busy--;
        node.Metrics.Busy.Add(now, -1);
        PullMessages(now, node);
    }

    private static int InboundEdge(Invocation invocation) =>
        invocation.Inbound?.Edge ?? invocation.Message?.Consumer?.Edge ?? -1;

    // Crash: every invocation in progress is abandoned. HTTP callers get no response and time out;
    // messages being handled return to their queue (the broker sees the connection drop); requests
    // waiting in replica queues are lost with the process.
    private void CrashWorkers(long now, NodeState node)
    {
        Invocation[] active = [.. node.Active];
        node.Active.Clear();
        node.Metrics.InFlight = 0;
        foreach (Invocation invocation in active)
        {
            invocation.Aborted = true;
            invocation.ActiveSlot = -1;
            node.Metrics.Fail();
            Emit(now, EventKind.ProcessingFailed, node.Index, InboundEdge(invocation), invocation.Correlation, invocation.Operation.Index, (int)FailureReason.Unavailable);
            if (invocation.Message is { } message)
            {
                Nack(now, message, FailureReason.Unavailable);
            }
        }

        foreach (Replica replica in node.Replicas)
        {
            while (replica.Waiting.TryDequeue(out Invocation? waiting))
            {
                waiting.Aborted = true;
                Emit(now, EventKind.Dropped, node.Index, InboundEdge(waiting), waiting.Correlation, (int)FailureReason.Unavailable, -1);
            }

            replica.Busy = 0;
        }

        node.Metrics.Busy.Set(now, 0);
        node.Metrics.Queue.Set(now, 0);
    }
}
