using System.Globalization;
using Cascade.Model;
using Cascade.Simulation.Kernel;

namespace Cascade.Simulation.Runtime;

/// <summary>
/// Discrete-event simulation of one scenario of an architecture document: traffic sources,
/// gateways, services and workers with replicas, bounded queues and worker pools, message brokers,
/// databases, caches and external APIs, with retries, timeouts, circuit breakers, transactional
/// outboxes, idempotent consumers and injected faults.
/// </summary>
/// <remarks>
/// <para>
/// The run produces three outputs while it advances: the <see cref="EventLog"/> (one record per
/// observable event), per-second <see cref="Metrics"/> rows, and the totals behind
/// <see cref="BuildSummary"/>. Every displayed number is derived from these.
/// </para>
/// <para>
/// Determinism: virtual time is integer microseconds; pending events are ordered by (time, sequence);
/// every stochastic decision draws from the random stream of the entity making it (component,
/// connection or traffic profile), derived from the scenario seed and the entity's id; collections
/// that are iterated are lists in document or insertion order. The same document, scenario, seed
/// and engine version therefore reproduce the same event stream on every runtime and for every
/// slice size.
/// </para>
/// <para>
/// The run covers virtual time [0, duration). Work still in progress at the end is cut off, not drained.
/// </para>
/// </remarks>
public sealed partial class SimulationRun : ISimulationRun
{
    /// <summary>Timeout for requests from traffic sources and gateways over connections without their own timeout.</summary>
    public const int DefaultClientTimeoutMs = 30_000;

    /// <summary>Interval at which outbox dispatchers poll for stored messages.</summary>
    public const long OutboxPollMicros = 200_000;

    /// <summary>Most outbox messages one dispatcher has in flight to the broker at a time.</summary>
    public const int OutboxBatchSize = 256;

    private readonly SimulationOptions _options;
    private readonly Scenario _scenario;
    private readonly long _duration;
    private readonly FutureEventList<PendingEvent> _pending;
    private readonly NodeState[] _nodes;
    private readonly EdgeState[] _edges;
    private readonly TrafficSourceProfile[] _profiles;
    private readonly ScheduledFault[] _faults;
    private readonly NodeMetrics _clients = new();
    private readonly long[] _failuresByReason = new long[Enum.GetValues<FailureReason>().Length];
    private readonly int[] _row = new int[MetricsRecorder.NodeRowFields];
    private readonly int[] _edgeRow = new int[MetricsRecorder.EdgeRowFields];

    private int _bucket;
    private bool _pendingOverflow;
    private int _nextCorrelation;
    private int _nextMessage;
    private int _clientsInFlight;

    private long _sent;
    private long _succeeded;
    private long _failed;
    private long _published;
    private long _delivered;
    private long _acked;
    private long _nacked;
    private long _deadLettered;
    private long _dropped;
    private long _duplicatesProcessed;
    private long _duplicatesSkipped;
    private long _outboxStored;
    private long _callAttempts;
    private long _callFailures;
    private long _retries;
    private long _circuitOpen;
    private long _breakerOpened;
    private long _breakerHalfOpened;
    private long _breakerClosed;

    /// <summary>Prepares a run of one scenario and schedules its first events.</summary>
    /// <param name="document">The architecture; it must be schema-valid and referentially intact.</param>
    /// <param name="scenarioId">Scenario to run; defaults to the active scenario, else the first.</param>
    /// <param name="options">Resource limits; defaults apply when null.</param>
    /// <exception cref="SimulationSetupException">The document cannot be simulated as it is.</exception>
    public SimulationRun(CascadeDocument document, string? scenarioId = null, SimulationOptions? options = null)
    {
        ArgumentNullException.ThrowIfNull(document);
        _options = options ?? new SimulationOptions();
        _options.Validate();
        _scenario = SelectScenario(document, scenarioId);
        _duration = _scenario.DurationMs * 1000L;
        _pending = new FutureEventList<PendingEvent>(4096, _options.MaxPendingEvents);

        _nodes = CompileNodes(document, _scenario.Seed);
        _edges = CompileEdges(document, _nodes, _scenario.Seed);
        CompileOperations();
        CompileBrokers();
        CompileRoutes();
        _profiles = CompileTraffic();
        _faults = CompileFaults();

        // Faults are scheduled first, so a fault and an arrival at the same instant apply in that order.
        for (int i = 0; i < _faults.Length; i++)
        {
            ScheduledFault fault = _faults[i];
            if (fault.Start < _duration)
            {
                Schedule(fault.Start, new PendingEvent(PendingKind.FaultStart, i, 0, null));
                Schedule(fault.End, new PendingEvent(PendingKind.FaultEnd, i, 0, null));
            }
        }

        for (int i = 0; i < _profiles.Length; i++)
        {
            long first = _profiles[i].Schedule.Next(0);
            if (first < _duration)
            {
                Schedule(first, new PendingEvent(PendingKind.Arrival, i, 0, null));
            }
        }
    }

    /// <inheritdoc />
    public EventLog Log { get; } = new();

    /// <summary>Per-second metric rows.</summary>
    public MetricsRecorder Metrics { get; } = new();

    /// <inheritdoc />
    public RunStatus Status { get; private set; } = RunStatus.Running;

    /// <inheritdoc />
    public long ProcessedEvents { get; private set; }

    /// <inheritdoc />
    public long VirtualTimeMicros { get; private set; }

    /// <summary>Length of the simulated scenario in microseconds.</summary>
    public long DurationMicros => _duration;

    /// <summary>The simulated scenario.</summary>
    public Scenario Scenario => _scenario;

    /// <summary>Bytes of output waiting to be drained: event records plus metric rows.</summary>
    public long PendingOutputBytes => ((long)Log.PendingCount * EventLog.RecordSize) + Metrics.PendingBytes;

    /// <inheritdoc />
    public RunStatus RunSlice(int maxEvents)
    {
        int handled = 0;
        while (Status == RunStatus.Running && handled < maxEvents)
        {
            if (PendingOutputBytes >= _options.SliceOutputLimitBytes)
            {
                break;
            }

            long next = _pending.PeekTime;
            long boundary = (_bucket + 1) * MetricsRecorder.BucketMicros;
            if (boundary < _duration && next >= boundary)
            {
                CloseBucket(boundary);
                handled++;
                continue;
            }

            if (next >= _duration)
            {
                Finish(RunStatus.Completed, _duration);
                break;
            }

            if (ProcessedEvents >= _options.MaxEvents)
            {
                Finish(RunStatus.EventLimitReached, VirtualTimeMicros);
                break;
            }

            _pending.TryDequeue(out long time, out PendingEvent pending);
            handled++;
            if (IsCancelledTimer(pending))
            {
                continue;
            }

            VirtualTimeMicros = time;
            Handle(time, pending);
            ProcessedEvents++;

            if (_pendingOverflow)
            {
                Finish(RunStatus.PendingLimitReached, time);
            }
        }

        return Status;
    }

    /// <summary>Totals of the run so far; complete once <see cref="Status"/> is no longer running.</summary>
    public SimulationSummary BuildSummary()
    {
        var failures = new List<FailureCount>();
        for (int reason = 1; reason < _failuresByReason.Length; reason++)
        {
            if (_failuresByReason[reason] > 0)
            {
                failures.Add(new FailureCount(reason, _failuresByReason[reason]));
            }
        }

        var nodes = new NodeTotals[_nodes.Length];
        long outboxPending = 0;
        for (int i = 0; i < _nodes.Length; i++)
        {
            NodeState node = _nodes[i];
            NodeMetrics m = node.Metrics;
            outboxPending += node.Outbox.Count + node.OutboxInFlight;
            nodes[i] = new NodeTotals
            {
                Index = i,
                Id = node.Model.Id,
                Arrivals = m.TotalArrivals,
                Completions = m.TotalCompletions,
                Errors = m.TotalErrors,
                Rejected = m.TotalRejected,
                P50Micros = m.TotalLatency.Percentile(500),
                P95Micros = m.TotalLatency.Percentile(950),
                P99Micros = m.TotalLatency.Percentile(990),
            };
        }

        return new SimulationSummary
        {
            Status = Status.ToString(),
            ScenarioId = _scenario.Id,
            Seed = _scenario.Seed,
            DurationMicros = _duration,
            VirtualTimeMicros = VirtualTimeMicros,
            ProcessedEvents = ProcessedEvents,
            LoggedEvents = Log.Count,
            Fingerprint = Log.Fingerprint.ToString("x16", CultureInfo.InvariantCulture),
            MetricsFingerprint = Metrics.Fingerprint.ToString("x16", CultureInfo.InvariantCulture),
            Requests = new RequestTotals
            {
                Sent = _sent,
                Succeeded = _succeeded,
                Failed = _failed,
                FailuresByReason = failures,
                P50Micros = _clients.TotalLatency.Percentile(500),
                P95Micros = _clients.TotalLatency.Percentile(950),
                P99Micros = _clients.TotalLatency.Percentile(990),
                MaxMicros = _clients.TotalLatency.Max,
            },
            Messages = new MessageTotals
            {
                Published = _published,
                Delivered = _delivered,
                Acked = _acked,
                Nacked = _nacked,
                DeadLettered = _deadLettered,
                Dropped = _dropped,
                DuplicatesProcessed = _duplicatesProcessed,
                DuplicatesSkipped = _duplicatesSkipped,
                OutboxStored = _outboxStored,
                OutboxPending = outboxPending,
            },
            Resilience = new ResilienceTotals
            {
                CallAttempts = _callAttempts,
                CallFailures = _callFailures,
                Retries = _retries,
                CircuitOpenRejections = _circuitOpen,
                BreakerOpened = _breakerOpened,
                BreakerHalfOpened = _breakerHalfOpened,
                BreakerClosed = _breakerClosed,
            },
            Nodes = nodes,
        };
    }

    private void Handle(long now, in PendingEvent e)
    {
        switch (e.Kind)
        {
            case PendingKind.Arrival:
                OnArrival(now, e.Index);
                break;
            case PendingKind.FaultStart:
                StartFault(now, e.Index);
                break;
            case PendingKind.FaultEnd:
                EndFault(now, e.Index);
                break;
            case PendingKind.RequestArrive:
                OnRequestArrive(now, (Call)e.Target!, e.Token);
                break;
            case PendingKind.ResponseArrive:
                OnResponseArrive(now, (Call)e.Target!, e.Token, (FailureReason)e.Index);
                break;
            case PendingKind.AttemptTimeout:
                OnAttemptTimeout(now, (Call)e.Target!, e.Token);
                break;
            case PendingKind.RetryDue:
                OnRetryDue(now, (Call)e.Target!);
                break;
            case PendingKind.WorkDone:
                OnWorkDone(now, (Invocation)e.Target!);
                break;
            case PendingKind.ServeDone:
                OnServeDone(now, (Call)e.Target!, e.Token, e.Index);
                break;
            case PendingKind.GatewayForward:
                OnGatewayForward(now, (GatewayExchange)e.Target!);
                break;
            case PendingKind.MessageVisible:
                OnMessageVisible(now, (Delivery)e.Target!);
                break;
            case PendingKind.DeliveryArrive:
                OnDeliveryArrive(now, (Delivery)e.Target!);
                break;
            case PendingKind.BreakerProbe:
                OnBreakerProbe(e.Index, e.Token, now);
                break;
            case PendingKind.OutboxPoll:
                OnOutboxPoll(now, _nodes[e.Index]);
                break;
            default:
                throw new InvalidOperationException($"Unknown pending event {e.Kind}.");
        }
    }

    // Every attempt schedules its timeout, and most attempts finish before it fires. The heap has no
    // removal, so such timers stay queued and are discarded here without counting as handled
    // events, which keeps the event budget a measure of real work.
    private static bool IsCancelledTimer(in PendingEvent e) =>
        e.Kind == PendingKind.AttemptTimeout && e.Target is Call call && (call.Token != e.Token || !call.Awaiting);

    private void Schedule(long time, in PendingEvent e)
    {
        if (!_pending.TryEnqueue(time, e))
        {
            _pendingOverflow = true;
        }
    }

    private void Emit(long now, EventKind kind, int node, int edge, int correlation, int value = 0, int detail = 0) =>
        Log.Append(now, kind, node, edge, correlation, value, detail);

    private static int Clamp(long micros) => (int)Math.Clamp(micros, int.MinValue, int.MaxValue);

    private void Finish(RunStatus status, long end)
    {
        while (_bucket * MetricsRecorder.BucketMicros < end)
        {
            CloseBucket(Math.Min(end, (_bucket + 1) * MetricsRecorder.BucketMicros));
        }

        if (status == RunStatus.Completed)
        {
            VirtualTimeMicros = _duration;
        }

        Status = status;
    }

    private void CloseBucket(long end)
    {
        int second = _bucket;
        long start = second * MetricsRecorder.BucketMicros;
        WriteNodeRow(second, -1, _clients, start, end, 0, _clientsInFlight, 1);
        _clients.ResetBucket();

        foreach (NodeState node in _nodes)
        {
            int flags = (node.Up ? 1 : 0) | (node.ActiveFaults.Count > 0 ? 2 : 0);
            WriteNodeRow(second, node.Index, node.Metrics, start, end, node.Up ? node.Metrics.Capacity : 0, node.Metrics.InFlight, flags);
            node.Metrics.ResetBucket();
        }

        foreach (EdgeState edge in _edges)
        {
            EdgeMetrics m = edge.Metrics;
            BreakerState breaker = edge.Breaker?.State ?? BreakerState.None;
            int flags = edge.ActiveFaults.Count > 0 ? 1 : 0;
            if (m.Count > 0 || m.Errors > 0 || breaker != BreakerState.None || flags != 0)
            {
                _edgeRow[0] = second;
                _edgeRow[1] = edge.Index;
                _edgeRow[2] = m.Count;
                _edgeRow[3] = m.Errors;
                _edgeRow[4] = (int)breaker;
                _edgeRow[5] = flags;
                Metrics.AddEdgeRow(_edgeRow);
            }

            m.ResetBucket();
        }

        _bucket++;
        Metrics.BucketsClosed++;
    }

    private void WriteNodeRow(int second, int node, NodeMetrics m, long start, long end, int capacity, int inFlight, int flags)
    {
        (int queueAverage, int queueMax) = m.Queue.Close(start, end);
        (int busyAverage, _) = m.Busy.Close(start, end);
        _row[0] = second;
        _row[1] = node;
        _row[2] = m.Arrivals;
        _row[3] = m.Completions;
        _row[4] = m.Errors;
        _row[5] = m.Rejected;
        _row[6] = Clamp(m.BucketLatency.Percentile(500));
        _row[7] = Clamp(m.BucketLatency.Percentile(950));
        _row[8] = Clamp(m.BucketLatency.Percentile(990));
        _row[9] = Clamp(m.BucketLatency.Max);
        _row[10] = queueAverage;
        _row[11] = queueMax;
        _row[12] = busyAverage;
        _row[13] = capacity;
        _row[14] = inFlight;
        _row[15] = flags;
        Metrics.AddNodeRow(_row);
    }

    private static Scenario SelectScenario(CascadeDocument document, string? scenarioId)
    {
        IReadOnlyList<Scenario> scenarios = document.Simulation.Scenarios;
        string? wanted = scenarioId ?? document.Simulation.ActiveScenarioId;
        Scenario? scenario = wanted is null ? (scenarios.Count > 0 ? scenarios[0] : null) : scenarios.FirstOrDefault(s => s.Id == wanted);
        return scenario ?? throw new SimulationSetupException(wanted is null
            ? "The document has no simulation scenario."
            : $"The document has no scenario with id \"{wanted}\".");
    }
}
