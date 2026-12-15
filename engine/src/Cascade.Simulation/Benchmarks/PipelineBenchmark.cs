using Cascade.Simulation.Kernel;

namespace Cascade.Simulation.Benchmarks;

/// <summary>
/// Fixed four-stage pipeline used to benchmark the kernel and verify determinism:
/// Poisson traffic → service (replicas × workers, bounded FIFO per replica) → broker queue
/// → consumer pool with acknowledgement, redelivery and dead-lettering.
/// </summary>
/// <remarks>
/// <para>
/// Queueing semantics: each arrival goes to the next replica in round-robin order and starts
/// immediately if that replica has an idle worker; otherwise it waits in the replica's FIFO, or is
/// rejected when the FIFO is full. A finished request either fails (Bernoulli) or publishes a
/// message that reaches the broker after a fixed 1 ms publish latency. Consumers take messages
/// FIFO; a failed attempt is negatively acknowledged and requeued at the same timestamp until
/// <see cref="PipelineBenchmarkScenario.MaxDeliveries"/> is reached, then it is dead-lettered.
/// </para>
/// <para>
/// Every stochastic decision draws from a per-entity <see cref="Pcg32"/> stream, and events are
/// ordered by <see cref="FutureEventList{T}"/>, so identical scenarios produce identical
/// <see cref="EventLog.Fingerprint"/> values on every runtime and for every slice size.
/// </para>
/// </remarks>
public sealed class PipelineBenchmark : ISimulationRun
{
    /// <summary>Node index of the traffic source.</summary>
    public const int SourceNode = 0;

    /// <summary>Node index of the service.</summary>
    public const int ServiceNode = 1;

    /// <summary>Node index of the broker.</summary>
    public const int BrokerNode = 2;

    /// <summary>Node index of the consumer.</summary>
    public const int ConsumerNode = 3;

    private const long PublishLatencyMicros = 1_000;

    private readonly PipelineBenchmarkScenario _scenario;
    private readonly FutureEventList<PipelineEvent> _pending;
    private readonly int[] _busyWorkers;
    private readonly Queue<int>[] _replicaQueues;
    private readonly Queue<(int Correlation, int Attempt)> _brokerQueue = new();
    private readonly Pcg32 _arrivals;
    private readonly Pcg32 _service;
    private readonly Pcg32 _consumer;
    private int _nextCorrelation;
    private int _nextReplica;
    private int _consumerBusy;

    /// <summary>Validates the scenario and schedules the first arrival.</summary>
    /// <param name="scenario">Run parameters.</param>
    public PipelineBenchmark(PipelineBenchmarkScenario scenario)
    {
        ArgumentNullException.ThrowIfNull(scenario);
        scenario.Validate();
        _scenario = scenario;
        _pending = new FutureEventList<PipelineEvent>(1024, scenario.MaxPendingEvents);
        _busyWorkers = new int[scenario.Replicas];
        _replicaQueues = new Queue<int>[scenario.Replicas];
        for (int i = 0; i < scenario.Replicas; i++)
        {
            _replicaQueues[i] = new Queue<int>();
        }

        _arrivals = Pcg32.ForEntity(scenario.Seed, "traffic:source");
        _service = Pcg32.ForEntity(scenario.Seed, "node:service");
        _consumer = Pcg32.ForEntity(scenario.Seed, "node:consumer");
        ScheduleNextArrival(0);
    }

    /// <summary>Observable events produced so far.</summary>
    public EventLog Log { get; } = new();

    /// <summary>Virtual time of the most recently handled event.</summary>
    public long VirtualTimeMicros { get; private set; }

    /// <summary>Kernel events handled so far.</summary>
    public long ProcessedEvents { get; private set; }

    /// <summary>Current lifecycle state.</summary>
    public RunStatus Status { get; private set; } = RunStatus.Running;

    /// <summary>
    /// Handles at most <paramref name="maxEvents"/> kernel events and returns. Callers invoke it
    /// repeatedly, which lets a host interleave batch delivery and cancellation checks; the event
    /// stream is identical for any slice size.
    /// </summary>
    /// <param name="maxEvents">Upper bound on events handled in this call.</param>
    /// <returns>The status after the slice.</returns>
    public RunStatus RunSlice(int maxEvents)
    {
        int handled = 0;
        while (Status == RunStatus.Running && handled < maxEvents)
        {
            if (_pending.IsEmpty || _pending.PeekTime > _scenario.DurationMicros)
            {
                Status = RunStatus.Completed;
                break;
            }

            if (ProcessedEvents >= _scenario.MaxEvents)
            {
                Status = RunStatus.EventLimitReached;
                break;
            }

            _pending.TryDequeue(out long time, out PipelineEvent next);
            VirtualTimeMicros = time;
            Handle(time, next);
            handled++;
            ProcessedEvents++;
        }

        return Status;
    }

    private void Handle(long now, in PipelineEvent next)
    {
        switch (next.Type)
        {
            case PipelineEventType.Arrival:
                OnArrival(now);
                break;
            case PipelineEventType.ServiceDone:
                OnServiceDone(now, next);
                break;
            case PipelineEventType.BrokerEnqueue:
                OnBrokerEnqueue(now, next);
                break;
            case PipelineEventType.ConsumerDone:
                OnConsumerDone(now, next);
                break;
            default:
                throw new InvalidOperationException($"Unknown event type {next.Type}.");
        }
    }

    private void OnArrival(long now)
    {
        int correlation = _nextCorrelation++;
        Log.Append(now, EventKind.RequestReceived, ServiceNode, -1, correlation);

        int replica = _nextReplica;
        _nextReplica = (_nextReplica + 1) % _scenario.Replicas;

        if (_busyWorkers[replica] < _scenario.WorkersPerReplica)
        {
            StartService(now, replica, correlation);
        }
        else if (_replicaQueues[replica].Count < _scenario.QueueCapacity)
        {
            _replicaQueues[replica].Enqueue(correlation);
        }
        else
        {
            Log.Append(now, EventKind.Rejected, ServiceNode, -1, correlation, replica);
        }

        ScheduleNextArrival(now);
    }

    private void StartService(long now, int replica, int correlation)
    {
        _busyWorkers[replica]++;
        Log.Append(now, EventKind.ProcessingStarted, ServiceNode, -1, correlation, replica);
        long duration = _service.NextExponentialMicros(_scenario.ServiceMeanMicros);
        Schedule(now + duration, new PipelineEvent(PipelineEventType.ServiceDone, replica, correlation, 0));
    }

    private void OnServiceDone(long now, in PipelineEvent done)
    {
        _busyWorkers[done.Replica]--;
        if (_service.NextBernoulli(_scenario.ServiceFailureProbability))
        {
            Log.Append(now, EventKind.ProcessingFailed, ServiceNode, -1, done.Correlation, done.Replica);
        }
        else
        {
            Log.Append(now, EventKind.ProcessingCompleted, ServiceNode, -1, done.Correlation, done.Replica);
            Log.Append(now, EventKind.Published, BrokerNode, -1, done.Correlation);
            Schedule(now + PublishLatencyMicros, new PipelineEvent(PipelineEventType.BrokerEnqueue, 0, done.Correlation, 1));
        }

        // The freed worker immediately takes the oldest waiting request of the same replica.
        if (_replicaQueues[done.Replica].TryDequeue(out int waiting))
        {
            StartService(now, done.Replica, waiting);
        }
    }

    private void OnBrokerEnqueue(long now, in PipelineEvent message)
    {
        Log.Append(now, EventKind.Enqueued, BrokerNode, -1, message.Correlation, message.Attempt);
        _brokerQueue.Enqueue((message.Correlation, message.Attempt));
        DispatchToConsumers(now);
    }

    private void DispatchToConsumers(long now)
    {
        while (_consumerBusy < _scenario.ConsumerWorkers && _brokerQueue.TryDequeue(out var message))
        {
            _consumerBusy++;
            Log.Append(now, EventKind.Consumed, ConsumerNode, -1, message.Correlation, message.Attempt);
            long duration = _consumer.NextExponentialMicros(_scenario.ConsumerMeanMicros);
            Schedule(now + duration, new PipelineEvent(PipelineEventType.ConsumerDone, 0, message.Correlation, message.Attempt));
        }
    }

    private void OnConsumerDone(long now, in PipelineEvent done)
    {
        _consumerBusy--;
        if (_consumer.NextBernoulli(_scenario.ConsumerFailureProbability))
        {
            Log.Append(now, EventKind.Nacked, ConsumerNode, -1, done.Correlation, done.Attempt);
            if (done.Attempt >= _scenario.MaxDeliveries)
            {
                Log.Append(now, EventKind.DeadLettered, BrokerNode, -1, done.Correlation, done.Attempt);
            }
            else
            {
                // Redelivery is scheduled at the current time; the sequence tie-break places it
                // after events already pending for this microsecond.
                Schedule(now, new PipelineEvent(PipelineEventType.BrokerEnqueue, 0, done.Correlation, done.Attempt + 1));
            }
        }
        else
        {
            Log.Append(now, EventKind.Acked, ConsumerNode, -1, done.Correlation, done.Attempt);
        }

        DispatchToConsumers(now);
    }

    private void ScheduleNextArrival(long now)
    {
        long next = now + _arrivals.NextExponentialMicros(1_000_000.0 / _scenario.ArrivalsPerSecond);
        if (next <= _scenario.DurationMicros)
        {
            Schedule(next, new PipelineEvent(PipelineEventType.Arrival, 0, 0, 0));
        }
    }

    private void Schedule(long time, in PipelineEvent next)
    {
        if (!_pending.TryEnqueue(time, next))
        {
            Status = RunStatus.PendingLimitReached;
        }
    }

    private enum PipelineEventType : byte
    {
        Arrival,
        ServiceDone,
        BrokerEnqueue,
        ConsumerDone,
    }

    private readonly record struct PipelineEvent(PipelineEventType Type, int Replica, int Correlation, int Attempt);
}
