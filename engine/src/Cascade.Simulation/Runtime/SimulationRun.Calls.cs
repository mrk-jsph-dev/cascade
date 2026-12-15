using Cascade.Model;
using Cascade.Simulation.Kernel;

namespace Cascade.Simulation.Runtime;

// Outbound calls and the components that serve them.
//
// An attempt travels to the connection's target after a sampled one-way network delay; the target
// answers with Respond, which sends the outcome back after another delay. A per-attempt timeout
// races the response. Each attempt has its own token, so whichever of response and timeout arrives
// second finds a newer token and is ignored. A request that arrives after its caller gave up is
// still served (the server cannot know), which is how timeouts waste capacity in real systems.
public sealed partial class SimulationRun
{
    private void StartAttempt(long now, Call call)
    {
        call.Attempt++;
        call.Token++;
        EdgeState edge = _edges[call.Edge];
        if (call.Breaker is { } breaker && !breaker.TryAcquire())
        {
            _circuitOpen++;
            _callAttempts++;
            _callFailures++;
            Emit(now, EventKind.CallFailed, call.Caller, call.Edge, call.Correlation, call.Attempt, (int)FailureReason.CircuitOpen);
            FinishCall(now, call, FailureReason.CircuitOpen);
            return;
        }

        call.Awaiting = true;
        call.AttemptStartedAt = now;
        if (call.LogAttempts)
        {
            _callAttempts++;
        }

        Emit(now, EventKind.CallStarted, call.Caller, call.Edge, call.Correlation, call.Attempt);
        edge.Metrics.Send();
        Schedule(now + call.TimeoutMicros, new PendingEvent(PendingKind.AttemptTimeout, 0, call.Token, call));

        if (edge.PartitionCount > 0 || (edge.DropProbability > 0 && edge.Random.NextBernoulli(edge.DropProbability)))
        {
            // Lost on the way: only the timeout will end this attempt.
            Emit(now, EventKind.Dropped, call.Caller, call.Edge, call.Correlation, (int)FailureReason.NetworkLoss, call.MessageId);
            return;
        }

        Schedule(now + edge.SampleDelay(), new PendingEvent(PendingKind.RequestArrive, 0, call.Token, call));
    }

    private void OnRequestArrive(long now, Call call, int token)
    {
        EdgeState edge = _edges[call.Edge];
        if (edge.ErrorOverride >= 0 && edge.Random.NextBernoulli(edge.ErrorOverride))
        {
            Respond(now, call, token, FailureReason.Error);
            return;
        }

        NodeState target = _nodes[edge.Target];
        switch (target.Role)
        {
            case NodeRole.Gateway:
                GatewayReceive(now, target, call, token);
                break;
            case NodeRole.Service:
            case NodeRole.Worker:
                ServiceReceive(now, target, call, token);
                break;
            case NodeRole.Database:
                DatabaseReceive(now, target, call, token);
                break;
            case NodeRole.Cache:
            case NodeRole.External:
                target.Metrics.Arrive();
                if (!target.Up)
                {
                    target.Metrics.Fail();
                    Respond(now, call, token, FailureReason.Unavailable);
                    return;
                }

                target.Metrics.InFlight++;
                call.ServedFrom = now;
                long delay = target.Latency.Sample(target.Random) + target.AddedLatencyMicros;
                Schedule(now + delay, new PendingEvent(PendingKind.ServeDone, target.Epoch, token, call));
                break;
            case NodeRole.Broker:
                BrokerReceive(now, target, call, token);
                break;
            default:
                Respond(now, call, token, FailureReason.Unavailable);
                break;
        }
    }

    /// <summary>Sends a server's answer back over the call's connection.</summary>
    private void Respond(long now, Call call, int token, FailureReason reason)
    {
        // The caller already gave up on this attempt; nobody is listening.
        if (token != call.Token || !call.Awaiting)
        {
            return;
        }

        EdgeState edge = _edges[call.Edge];
        if (edge.PartitionCount > 0)
        {
            return;
        }

        Schedule(now + edge.SampleDelay(), new PendingEvent(PendingKind.ResponseArrive, (int)reason, token, call));
    }

    private void OnResponseArrive(long now, Call call, int token, FailureReason reason)
    {
        if (token == call.Token && call.Awaiting)
        {
            CompleteAttempt(now, call, reason);
        }
    }

    private void OnAttemptTimeout(long now, Call call, int token)
    {
        if (token == call.Token && call.Awaiting)
        {
            CompleteAttempt(now, call, FailureReason.Timeout);
        }
    }

    private void CompleteAttempt(long now, Call call, FailureReason reason)
    {
        call.Awaiting = false;
        call.Token++;
        bool success = reason == FailureReason.None;
        EdgeState edge = _edges[call.Edge];

        if (call.Breaker is { } breaker)
        {
            switch (breaker.Record(now, success))
            {
                case BreakerState.Open:
                    _breakerOpened++;
                    Emit(now, EventKind.BreakerOpened, call.Caller, call.Edge, call.Correlation, breaker.LastTrip.Failures, breaker.LastTrip.Total);
                    Schedule(now + breaker.BreakMicros, new PendingEvent(PendingKind.BreakerProbe, call.Edge, breaker.Generation, null));
                    break;
                case BreakerState.Closed:
                    _breakerClosed++;
                    Emit(now, EventKind.BreakerClosed, call.Caller, call.Edge, call.Correlation);
                    break;
            }
        }

        if (!success)
        {
            edge.Metrics.Fail();
        }

        if (call.LogAttempts)
        {
            if (success)
            {
                Emit(now, EventKind.CallSucceeded, call.Caller, call.Edge, call.Correlation, call.Attempt, Clamp(now - call.AttemptStartedAt));
            }
            else
            {
                _callFailures++;
                Emit(now, EventKind.CallFailed, call.Caller, call.Edge, call.Correlation, call.Attempt, (int)reason);
            }
        }

        if (!success && call.Retry is { Enabled: true } retry && call.Attempt < retry.MaxAttempts && reason != FailureReason.NoRoute)
        {
            long delay = Backoff(retry, call.Attempt, _nodes[call.Caller].Random);
            _retries++;
            Emit(now, EventKind.RetryScheduled, call.Caller, call.Edge, call.Correlation, call.Attempt + 1, Clamp(delay));
            Schedule(now + delay, new PendingEvent(PendingKind.RetryDue, 0, 0, call));
            return;
        }

        FinishCall(now, call, reason);
    }

    /// <summary>
    /// Delay before retry number <paramref name="failedAttempt"/> + 1: the initial delay, doubled per
    /// failed attempt for exponential backoff, capped at the maximum. Jitter keeps half of the delay
    /// and randomizes the other half ("equal jitter"), so retries from many callers spread out
    /// without ever retrying immediately.
    /// </summary>
    internal static long Backoff(RetryPolicy retry, int failedAttempt, Pcg32 random)
    {
        long delayMs = retry.InitialMs;
        if (retry.Backoff == RetryBackoff.Exponential)
        {
            delayMs = retry.InitialMs * (1L << Math.Min(failedAttempt - 1, 30));
        }

        if (retry.MaxMs > 0)
        {
            delayMs = Math.Min(delayMs, Math.Max(retry.MaxMs, retry.InitialMs));
        }

        long delay = delayMs * 1000;
        if (retry.Jitter && delay > 1)
        {
            long half = delay / 2;
            delay = half + (long)(random.NextDouble() * (delay - half + 1));
        }

        return delay;
    }

    private void OnRetryDue(long now, Call call)
    {
        if (call.Owner is Invocation { Aborted: true })
        {
            return;
        }

        StartAttempt(now, call);
    }

    private void FinishCall(long now, Call call, FailureReason reason)
    {
        switch (call.Owner)
        {
            case Invocation invocation:
                OnStepFinished(now, invocation, call, reason);
                break;
            case ClientRequest client:
                OnClientFinished(now, client, call, reason);
                break;
            case GatewayExchange exchange:
                OnGatewayFinished(now, exchange, reason);
                break;
            case OutboxEntry entry:
                OnOutboxPublished(now, entry, reason);
                break;
        }
    }

    private void OnBreakerProbe(int edgeIndex, int generation, long now)
    {
        EdgeState edge = _edges[edgeIndex];
        if (edge.Breaker is { } breaker && breaker.TryHalfOpen(generation))
        {
            _breakerHalfOpened++;
            Emit(now, EventKind.BreakerHalfOpened, edge.Source, edge.Index, -1);
        }
    }

    // Traffic sources.

    private void OnArrival(long now, int profileIndex)
    {
        TrafficSourceProfile profile = _profiles[profileIndex];
        long next = profile.Schedule.Next(now);
        if (next < _duration)
        {
            Schedule(next, new PendingEvent(PendingKind.Arrival, profileIndex, 0, null));
        }

        NodeState source = profile.Source;
        if (source.SourceEdge < 0)
        {
            return;
        }

        int correlation = _nextCorrelation++;
        _sent++;
        source.Metrics.Arrive();
        source.Metrics.InFlight++;
        _clients.Arrive();
        _clientsInFlight++;
        EdgeState edge = _edges[source.SourceEdge];
        var call = new Call
        {
            Kind = CallKind.Http,
            Edge = edge.Index,
            Owner = new ClientRequest(source, correlation, now),
            Caller = source.Index,
            Correlation = correlation,
            TimeoutMicros = (edge.TimeoutMs ?? DefaultClientTimeoutMs) * 1000L,
            Destination = source.SourceDestination,
            Operation = source.SourceOperation,
            LogAttempts = false,
        };
        StartAttempt(now, call);
    }

    private void OnClientFinished(long now, ClientRequest client, Call call, FailureReason reason)
    {
        long latency = now - client.StartedAt;
        NodeState source = client.Source;
        source.Metrics.InFlight--;
        _clientsInFlight--;
        if (reason == FailureReason.None)
        {
            _succeeded++;
            source.Metrics.Complete(latency);
            _clients.Complete(latency);
            Emit(now, EventKind.RequestSucceeded, source.Index, call.Edge, client.Correlation, Clamp(latency));
        }
        else
        {
            _failed++;
            _failuresByReason[(int)reason]++;
            source.Metrics.Fail();
            _clients.Fail();
            Emit(now, EventKind.RequestFailed, source.Index, call.Edge, client.Correlation, Clamp(latency), (int)reason);
        }
    }

    // Gateways: optional token-bucket rate limit, a sampled routing latency, then forwarding without
    // retries; the response is relayed as-is.

    private void GatewayReceive(long now, NodeState gateway, Call call, int token)
    {
        gateway.Metrics.Arrive();
        Emit(now, EventKind.RequestReceived, gateway.Index, call.Edge, call.Correlation, -1);
        FailureReason refusal = !gateway.Up ? FailureReason.Unavailable
            : gateway.RateLimit is { } limit && !limit.TryTake(now) ? FailureReason.RateLimited
            : FailureReason.None;
        if (refusal != FailureReason.None)
        {
            Reject(now, gateway, call, token, refusal);
            return;
        }

        if (gateway.ErrorOverride >= 0 && gateway.Random.NextBernoulli(gateway.ErrorOverride))
        {
            gateway.Metrics.Fail();
            Respond(now, call, token, FailureReason.Error);
            return;
        }

        gateway.Metrics.InFlight++;
        long delay = gateway.Latency.Sample(gateway.Random) + gateway.AddedLatencyMicros;
        Schedule(now + delay, new PendingEvent(PendingKind.GatewayForward, 0, 0, new GatewayExchange(gateway, call, token, gateway.Epoch, now)));
    }

    private void OnGatewayForward(long now, GatewayExchange exchange)
    {
        NodeState gateway = exchange.Gateway;
        if (exchange.Epoch != gateway.Epoch)
        {
            return;
        }

        if (!gateway.Routes.TryGetValue(exchange.Inbound.Destination, out int route))
        {
            gateway.Metrics.InFlight--;
            Reject(now, gateway, exchange.Inbound, exchange.InboundToken, FailureReason.NoRoute);
            return;
        }

        EdgeState edge = _edges[route];
        var call = new Call
        {
            Kind = CallKind.Http,
            Edge = route,
            Owner = exchange,
            Caller = gateway.Index,
            Correlation = exchange.Inbound.Correlation,
            TimeoutMicros = (edge.TimeoutMs ?? DefaultClientTimeoutMs) * 1000L,
            Destination = exchange.Inbound.Destination,
            Operation = exchange.Inbound.Operation,
        };
        StartAttempt(now, call);
    }

    private void OnGatewayFinished(long now, GatewayExchange exchange, FailureReason reason)
    {
        NodeState gateway = exchange.Gateway;
        if (exchange.Epoch != gateway.Epoch)
        {
            return;
        }

        gateway.Metrics.InFlight--;
        if (reason == FailureReason.None)
        {
            gateway.Metrics.Complete(now - exchange.ReceivedAt);
        }
        else
        {
            gateway.Metrics.Fail();
        }

        Respond(now, exchange.Inbound, exchange.InboundToken, reason);
    }

    private void Reject(long now, NodeState node, Call call, int token, FailureReason reason)
    {
        Emit(now, EventKind.Rejected, node.Index, call.Edge, call.Correlation, (int)reason);
        node.Metrics.Reject();
        Respond(now, call, token, reason);
    }

    // Databases: a connection pool per owning component; queries wait FIFO for a connection.

    private void DatabaseReceive(long now, NodeState database, Call call, int token)
    {
        database.Metrics.Arrive();
        call.ServedFrom = now;
        if (!database.Up)
        {
            database.Metrics.Fail();
            Respond(now, call, token, FailureReason.Unavailable);
            return;
        }

        ConnectionPool pool = _edges[call.Edge].Pool!;
        if (pool.InUse < pool.Size)
        {
            Serve(now, database, pool, call, token);
        }
        else
        {
            pool.Waiting.Enqueue((call, token));
            database.Metrics.Queue.Add(now, 1);
        }
    }

    private void Serve(long now, NodeState database, ConnectionPool pool, Call call, int token)
    {
        pool.InUse++;
        database.Metrics.Busy.Add(now, 1);
        database.Metrics.InFlight++;
        long latency = (call.Write ? database.WriteLatency : database.Latency).Sample(database.Random);
        if (database.Slowdown != 1)
        {
            latency = (long)Math.Min(latency * database.Slowdown, SampledDistribution.MaxMicros);
        }

        Schedule(now + latency + database.AddedLatencyMicros, new PendingEvent(PendingKind.ServeDone, database.Epoch, token, call));
    }

    private void OnServeDone(long now, Call call, int token, int epoch)
    {
        NodeState server = _nodes[_edges[call.Edge].Target];
        server.Metrics.InFlight--;
        if (epoch != server.Epoch)
        {
            // The server crashed while handling the request; the connection was reset.
            server.Metrics.Fail();
            Respond(now, call, token, FailureReason.Unavailable);
            return;
        }

        FailureReason reason = FailureReason.None;
        switch (server.Role)
        {
            case NodeRole.Database:
                ConnectionPool pool = _edges[call.Edge].Pool!;
                pool.InUse--;
                server.Metrics.Busy.Add(now, -1);
                if (server.ErrorOverride >= 0 && server.Random.NextBernoulli(server.ErrorOverride))
                {
                    reason = FailureReason.Error;
                }

                if (pool.Waiting.TryDequeue(out (Call Call, int Token) next))
                {
                    server.Metrics.Queue.Add(now, -1);
                    Serve(now, server, pool, next.Call, next.Token);
                }

                break;
            case NodeRole.Cache:
                if (server.ErrorOverride >= 0 && server.Random.NextBernoulli(server.ErrorOverride))
                {
                    reason = FailureReason.Error;
                }
                else if (call.Kind == CallKind.CacheGet)
                {
                    call.CacheHit = server.Random.NextBernoulli(server.HitProbability);
                    Emit(now, call.CacheHit ? EventKind.CacheHit : EventKind.CacheMiss, server.Index, call.Edge, call.Correlation);
                }

                break;
            default:
                if (server.Random.NextBernoulli(server.EffectiveErrorProbability))
                {
                    reason = FailureReason.Error;
                }

                break;
        }

        if (reason == FailureReason.None)
        {
            server.Metrics.Complete(now - call.ServedFrom);
        }
        else
        {
            server.Metrics.Fail();
        }

        Respond(now, call, token, reason);
    }
}
