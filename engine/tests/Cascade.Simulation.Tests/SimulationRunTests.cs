using Cascade.Simulation.Kernel;
using Cascade.Simulation.Runtime;
using static Cascade.Simulation.Tests.TestDocument;

namespace Cascade.Simulation.Tests;

public class SimulationRunTests
{
    // Reference fingerprints of the e-commerce example. The browser test asserts the same values,
    // so a change here is a cross-runtime determinism break unless it is a deliberate model change.
    private const string SteadyFingerprint = "5ffad31ec71620eb";
    private const string OutageFingerprint = "9bf2b5476ea71e0e";

    public static TheoryData<string> Examples() => [.. ExampleNames()];

    [Fact]
    public void Ecommerce_scenarios_match_reference_fingerprints()
    {
        CascadeDocument doc = Example("ecommerce");
        Assert.Equal(SteadyFingerprint, RunRecorder.Run_(doc, scenarioId: "s-steady").Summary.Fingerprint);
        Assert.Equal(OutageFingerprint, RunRecorder.Run_(doc, scenarioId: "s-provider-outage").Summary.Fingerprint);
    }

    [Theory]
    [MemberData(nameof(Examples))]
    public void Every_example_scenario_completes_and_replays_identically(string name)
    {
        CascadeDocument doc = Example(name);
        foreach (Scenario scenario in doc.Simulation.Scenarios)
        {
            RunRecorder first = RunRecorder.Run_(doc, scenarioId: scenario.Id);
            RunRecorder second = RunRecorder.Run_(doc, sliceSize: 777, scenarioId: scenario.Id);

            Assert.Equal("Completed", first.Summary.Status);
            Assert.True(first.Summary.Requests.Sent > 0, $"{name}/{scenario.Id} sent no requests");
            Assert.Equal(first.Summary.Fingerprint, second.Summary.Fingerprint);
            Assert.Equal(first.Summary.MetricsFingerprint, second.Summary.MetricsFingerprint);
            Assert.Equal(Json(first.Summary), Json(second.Summary));
        }
    }

    [Theory]
    [InlineData(1)]
    [InlineData(13)]
    [InlineData(1_000_000)]
    public void Slice_size_and_draining_do_not_change_results(int sliceSize)
    {
        CascadeDocument doc = Example("ecommerce");
        var undrained = new SimulationRun(doc, "s-steady");
        while (undrained.RunSlice(100_000) == RunStatus.Running)
        {
        }

        RunRecorder sliced = RunRecorder.Run_(doc, sliceSize, scenarioId: "s-steady");
        Assert.Equal(undrained.Log.Fingerprint.ToString("x16", System.Globalization.CultureInfo.InvariantCulture), sliced.Summary.Fingerprint);
        Assert.Equal(undrained.Metrics.Fingerprint, sliced.Run.Metrics.Fingerprint);
    }

    [Fact]
    public void Design_intent_and_draft_connections_do_not_change_the_simulated_events()
    {
        CascadeDocument doc = Example("ecommerce");
        string payments = doc.Nodes.Single(node => node.Id == "n-payments").Id;
        string database = doc.Nodes.Single(node => node.Id == "n-orders-db").Id;
        var draft = new DraftEdge
        {
            Id = "e-draft",
            Source = new NodeEndpoint { NodeId = database },
            Target = new NodeEndpoint { NodeId = payments },
            Spec = new DraftEdgeSpec { Intent = "Reconcile settled payments" },
        };
        CascadeDocument sketched = doc with
        {
            Style = null,
            Edges = [.. doc.Edges, draft],
            Design = doc.Design with
            {
                System = new SystemDesign { StyleDecision = new Decision { Status = DecisionStatus.Unresolved }, Summary = "Draft" },
                Assumptions = [new DesignNote { Id = "a-1", Statement = "Peak traffic is ten times the average" }],
            },
        };

        Assert.Equal(SteadyFingerprint, RunRecorder.Run_(sketched, scenarioId: "s-steady").Summary.Fingerprint);
    }

    [Fact]
    public void Different_seeds_give_different_runs()
    {
        CascadeDocument doc = Example("ecommerce");
        Scenario steady = doc.Simulation.Scenarios[0];
        CascadeDocument reseeded = doc with { Simulation = doc.Simulation with { Scenarios = [steady with { Seed = steady.Seed + 1 }] } };
        Assert.NotEqual(RunRecorder.Run_(doc, scenarioId: steady.Id).Summary.Fingerprint, RunRecorder.Run_(reseeded, scenarioId: steady.Id).Summary.Fingerprint);
    }

    [Fact]
    public void Payment_provider_outage_trips_the_breaker_and_recovers()
    {
        RunRecorder r = RunRecorder.Run_(Example("ecommerce"), scenarioId: "s-provider-outage");
        long faultStart = r.Of(EventKind.FaultActivated).Single().Time;
        long faultEnd = r.Of(EventKind.FaultRecovered).Single().Time;
        Assert.Equal(30_000_000, faultStart);
        Assert.Equal(75_000_000, faultEnd);

        // Retries happen before the breaker opens; it opens only during the outage.
        long opened = r.Of(EventKind.BreakerOpened).First().Time;
        Assert.InRange(opened, faultStart, faultEnd);
        Assert.Contains(r.Of(EventKind.RetryScheduled), e => e.Time >= faultStart && e.Time < opened);

        // Half-open probes follow each opening; the breaker closes only after the fault ends.
        Assert.All(r.Of(EventKind.BreakerHalfOpened), e => Assert.True(e.Time > opened));
        SimEventRecord closed = Assert.Single(r.Of(EventKind.BreakerClosed));
        Assert.True(closed.Time > faultEnd);

        // While open, calls fail fast and exhausted messages are dead-lettered.
        Assert.True(r.Summary.Resilience.CircuitOpenRejections > 0);
        Assert.True(r.Summary.Messages.DeadLettered > 0);
        Assert.All(r.Of(EventKind.DeadLettered), e => Assert.InRange(e.Time, faultStart, closed.Time));
    }

    [Fact]
    public void Requests_terminate_exactly_once_and_totals_add_up()
    {
        RunRecorder r = RunRecorder.Run_(Example("ecommerce"), scenarioId: "s-provider-outage");
        var finished = new HashSet<int>();
        foreach (SimEventRecord e in r.Events.Where(e => e.Kind is EventKind.RequestSucceeded or EventKind.RequestFailed))
        {
            Assert.True(finished.Add(e.Correlation), $"request {e.Correlation} finished twice");
        }

        RequestTotals totals = r.Summary.Requests;
        Assert.Equal(totals.Succeeded + totals.Failed, finished.Count);
        Assert.InRange(totals.Sent - finished.Count, 0, 50);

        // Per-second client rows add up to the run totals.
        int[][] clientRows = [.. r.NodeRows.Where(row => row[1] == -1)];
        Assert.Equal(120, clientRows.Length);
        Assert.Equal(totals.Sent, clientRows.Sum(row => (long)row[2]));
        Assert.Equal(totals.Succeeded, clientRows.Sum(row => (long)row[3]));
        Assert.Equal(totals.Failed, clientRows.Sum(row => (long)row[4]));
    }

    [Fact]
    public void Metric_rows_are_dense_per_second_and_respect_capacity()
    {
        RunRecorder r = RunRecorder.Run_(Example("ecommerce"), scenarioId: "s-steady");
        CascadeDocument doc = Example("ecommerce");
        Assert.Equal(60 * (doc.Nodes.Count + 1), r.NodeRows.Count);
        Assert.Equal(60, r.Run.Metrics.BucketsClosed);
        foreach (int[] row in r.NodeRows.Where(row => row[13] > 0))
        {
            Assert.InRange(row[12], 0, row[13] * 1000);
        }
    }

    [Fact]
    public void Constant_traffic_is_evenly_spaced()
    {
        CascadeDocument doc = new TestDocument()
            .Source("src", "op")
            .Service("svc", $"[{HttpOperation("op")}]")
            .Http("e", "src", "svc")
            .Constant("src", 100)
            .Duration(10_000)
            .Build();
        RunRecorder r = RunRecorder.Run_(doc);
        long[] starts = [.. r.Of(EventKind.CallStarted).Select(e => e.Time)];
        Assert.Equal(999, starts.Length);
        Assert.Equal(10_000, starts[0]);
        Assert.All(starts.Zip(starts.Skip(1)), pair => Assert.InRange(pair.Second - pair.First, 9_999, 10_001));
        // The last request is sent 10 ms before the end and is still in flight when the run stops.
        Assert.Equal(998, r.Summary.Requests.Succeeded);
        Assert.Equal(0, r.Summary.Requests.Failed);

        // Fixed timings: 0.5 ms each way plus 10 ms of processing.
        Assert.Equal(11_000, r.Of(EventKind.RequestSucceeded).First().Value);
    }

    [Fact]
    public void Described_components_and_uses_relationships_carry_nothing()
    {
        TestDocument Base() => new TestDocument()
            .Source("src", "op")
            .Service("svc", $"[{HttpOperation("op")}]")
            .Http("e", "src", "svc")
            .Constant("src", 100)
            .Duration(5_000);
        RunRecorder plain = RunRecorder.Run_(Base().Build());

        // Appended after the simulated parts, so every simulated index stays the same.
        RunRecorder described = RunRecorder.Run_(Base()
            .Described("web", "webApp")
            .Described("cdn", "cdn")
            .Described("search", "custom")
            .Uses("u1", "web", "svc")
            .Uses("u2", "cdn", "web")
            .Uses("u3", "svc", "search")
            .Build());

        Assert.Equal(plain.Summary.Fingerprint, described.Summary.Fingerprint);
        Assert.Equal(plain.Summary.Requests.Succeeded, described.Summary.Requests.Succeeded);
    }

    [Theory]
    [InlineData("""{"type":"ramp","fromRps":0,"toRps":100}""", 500)]
    [InlineData("""{"type":"step","fromRps":10,"toRps":50,"atMs":5000}""", 300)]
    [InlineData("""{"type":"burst","baseRps":10,"burstRps":110,"periodMs":2000,"burstMs":500}""", 350)]
    public void Deterministic_patterns_send_their_expected_volume(string pattern, int expected)
    {
        CascadeDocument doc = new TestDocument()
            .Source("src")
            .Service("svc", $"[{HttpOperation("op")}]", concurrency: 64)
            .Http("e", "src", "svc")
            .Traffic("src", pattern)
            .Build();
        Assert.InRange(RunRecorder.Run_(doc).Summary.Requests.Sent, expected - 2, expected);
    }

    [Fact]
    public void Poisson_traffic_matches_its_mean_rate()
    {
        CascadeDocument doc = new TestDocument()
            .Source("src")
            .Service("svc", $"[{HttpOperation("op")}]", concurrency: 64)
            .Http("e", "src", "svc")
            .Traffic("src", """{"type":"poisson","meanRps":200}""")
            .Duration(60_000)
            .Build();
        Assert.InRange(RunRecorder.Run_(doc).Summary.Requests.Sent, 11_500, 12_500);
    }

    [Fact]
    public void Full_queue_rejects_with_503_and_queue_never_exceeds_capacity()
    {
        CascadeDocument doc = new TestDocument()
            .Source("src")
            .Service("svc", $"[{HttpOperation("op")}]", replicas: 1, concurrency: 2, queue: 5, processingUs: 100_000)
            .Http("e", "src", "svc")
            .Constant("src", 100)
            .Build();
        RunRecorder r = RunRecorder.Run_(doc);
        Assert.Contains(r.Of(EventKind.Rejected), e => e.Value == (int)FailureReason.QueueFull);
        Assert.All(r.NodeRows.Where(row => row[1] == 1), row => Assert.InRange(row[11], 0, 5));
        Assert.Equal(r.Count(EventKind.Rejected), r.Summary.Requests.FailuresByReason.Single(f => f.Reason == (int)FailureReason.QueueFull).Count);
    }

    [Fact]
    public void Gateway_rate_limit_answers_429()
    {
        CascadeDocument doc = new TestDocument()
            .Source("src", "op")
            .Gateway("gw", permitsPerSecond: 50, burst: 10)
            .Service("svc", $"[{HttpOperation("op")}]", concurrency: 64)
            .Http("e1", "src", "gw")
            .Http("e2", "gw", "svc")
            .Constant("src", 100)
            .Build();
        RunRecorder r = RunRecorder.Run_(doc);
        long limited = r.Summary.Requests.FailuresByReason.Single(f => f.Reason == (int)FailureReason.RateLimited).Count;
        Assert.InRange(r.Summary.Requests.Succeeded, 500, 515);
        Assert.Equal(r.Summary.Requests.Failed, limited);
        Assert.Equal(limited, r.Of(EventKind.Rejected).Count(e => e.Value == (int)FailureReason.RateLimited));
        Assert.InRange(r.Summary.Requests.Sent - r.Summary.Requests.Succeeded - limited, 0, 1);
    }

    [Fact]
    public void Timeouts_retries_and_breaker_protect_a_slow_dependency()
    {
        CascadeDocument doc = new TestDocument()
            .Source("src", "op")
            .Service("svc", $"[{HttpOperation("op", $"[{Call("e2")}]")}]", concurrency: 64, resilience: Resilience(timeoutMs: 200, retries: 3, breaker: true))
            .External("api", latencyUs: 1_000_000)
            .Http("e1", "src", "svc")
            .Http("e2", "svc", "api")
            .Constant("src", 20)
            .Build();
        RunRecorder r = RunRecorder.Run_(doc);
        Assert.Contains(r.Of(EventKind.CallFailed), e => e.Detail == (int)FailureReason.Timeout);
        Assert.Contains(r.Of(EventKind.RetryScheduled), e => e.Value == 2 && e.Detail == 100_000);
        Assert.NotEmpty(r.Of(EventKind.BreakerOpened));
        Assert.Contains(r.Of(EventKind.CallFailed), e => e.Detail == (int)FailureReason.CircuitOpen);
        Assert.Equal(0, r.Summary.Requests.Succeeded);
    }

    [Fact]
    public void Crash_refuses_requests_until_recovery()
    {
        CascadeDocument doc = new TestDocument()
            .Source("src", "op")
            .Service("svc", $"[{HttpOperation("op")}]", concurrency: 64)
            .Http("e", "src", "svc")
            .Constant("src", 50)
            .Fault("""{"type":"crash","nodeId":"svc","startMs":2000,"durationMs":3000}""")
            .Build();
        RunRecorder r = RunRecorder.Run_(doc);
        SimEventRecord[] refused = [.. r.Of(EventKind.Rejected).Where(e => e.Value == (int)FailureReason.Unavailable)];
        Assert.InRange(refused.Length, 149, 151);
        Assert.All(refused, e => Assert.InRange(e.Time, 2_000_000, 5_000_000));
        Assert.Contains(r.NodeRows, row => row[0] == 3 && row[1] == 1 && (row[15] & 1) == 0 && row[13] == 0);
        Assert.Contains(r.NodeRows, row => row[0] == 6 && row[1] == 1 && (row[15] & 1) == 1);
    }

    [Fact]
    public void Outbox_survives_a_broker_outage_that_direct_publishing_does_not()
    {
        static CascadeDocument Build(bool outbox) => new TestDocument()
            .Source("src", "op")
            .Service("svc", $"[{HttpOperation("op", $"[{Query("e-db", true)},{PublishStep("e-pub", outbox)}]")}]", concurrency: 64)
            .Database("db")
            .Broker("mq", "ch")
            .Worker("wrk", $"[{MessageOperation("handle", "e-con")}]", concurrency: 64)
            .Http("e", "src", "svc")
            .Persistence("e-db", "svc", "db")
            .Publish("e-pub", "svc", "mq", "ch")
            .Consume("e-con", "mq", "ch", "wrk")
            .Constant("src", 50)
            .Fault("""{"type":"crash","nodeId":"mq","startMs":2000,"durationMs":2000}""")
            .Build();

        RunRecorder outbox = RunRecorder.Run_(Build(outbox: true));
        RunRecorder direct = RunRecorder.Run_(Build(outbox: false));

        // With the outbox every request succeeds and every stored message is published once the
        // broker is back; directly published messages are lost, failing their requests.
        Assert.Equal(0, outbox.Summary.Requests.Failed);
        Assert.Equal(outbox.Summary.Messages.OutboxStored, outbox.Summary.Messages.Published + outbox.Summary.Messages.OutboxPending);
        Assert.InRange(outbox.Summary.Messages.OutboxPending, 0, 20);
        Assert.InRange(direct.Summary.Requests.Failed, 95, 105);
        Assert.True(direct.Summary.Messages.Published < outbox.Summary.Messages.Published);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public void Inbox_skips_redelivered_messages_whose_write_committed(bool inbox)
    {
        // The handler writes, then calls a flaky API; a failed call redelivers a message whose
        // write already committed.
        CascadeDocument doc = new TestDocument()
            .Source("src", "op")
            .Service("svc", $"[{HttpOperation("op", $"[{PublishStep("e-pub", false)}]")}]", concurrency: 64)
            .Broker("mq", "ch", maxDeliveries: 5)
            .Worker("wrk", $"[{MessageOperation("handle", "e-con", $"[{Query("e-db", true)},{Call("e-api")}]")}]", concurrency: 64)
            .Database("db")
            .External("api", latencyUs: 1_000, errors: 0.3)
            .Http("e", "src", "svc")
            .Publish("e-pub", "svc", "mq", "ch")
            .Consume("e-con", "mq", "ch", "wrk", inbox)
            .Persistence("e-db", "wrk", "db")
            .Http("e-api", "wrk", "api")
            .Constant("src", 50)
            .Build();
        MessageTotals messages = RunRecorder.Run_(doc).Summary.Messages;
        if (inbox)
        {
            Assert.True(messages.DuplicatesSkipped > 0);
            Assert.Equal(0, messages.DuplicatesProcessed);
        }
        else
        {
            Assert.True(messages.DuplicatesProcessed > 0);
            Assert.Equal(0, messages.DuplicatesSkipped);
        }
    }

    [Fact]
    public void Topic_fans_out_and_queue_load_balances()
    {
        static RunRecorder Run(string type) => RunRecorder.Run_(new TestDocument()
            .Source("src", "op")
            .Service("svc", $"[{HttpOperation("op", $"[{PublishStep("e-pub", false)}]")}]", concurrency: 64)
            .Broker("mq", "ch", type)
            .Worker("a", $"[{MessageOperation("ha", "e-a")}]")
            .Worker("b", $"[{MessageOperation("hb", "e-b")}]")
            .Http("e", "src", "svc")
            .Publish("e-pub", "svc", "mq", "ch")
            .Consume("e-a", "mq", "ch", "a")
            .Consume("e-b", "mq", "ch", "b")
            .Constant("src", 20)
            .Build());

        RunRecorder topic = Run("topic");
        RunRecorder queue = Run("queue");
        Assert.InRange(topic.Summary.Messages.Acked, (2 * topic.Summary.Messages.Published) - 4, 2 * topic.Summary.Messages.Published);
        Assert.InRange(queue.Summary.Messages.Acked, queue.Summary.Messages.Published - 2, queue.Summary.Messages.Published);
        long a = queue.Summary.Nodes[3].Arrivals;
        long b = queue.Summary.Nodes[4].Arrivals;
        Assert.InRange(a - b, -1, 1);
    }

    [Fact]
    public void Cache_hit_skips_the_modelled_cache_aside_path()
    {
        CascadeDocument doc = new TestDocument()
            .Source("src", "op")
            .Service("svc", $"[{HttpOperation("op", $"[{CacheGet("e-c")},{Query("e-db", false)},{CacheSet("e-c")}]")}]", concurrency: 64)
            .Cache("cache", hit: 0.8)
            .Database("db")
            .Http("e", "src", "svc")
            .CacheEdge("e-c", "svc", "cache")
            .Persistence("e-db", "svc", "db")
            .Constant("src", 100)
            .Build();
        RunRecorder r = RunRecorder.Run_(doc);
        int misses = r.Count(EventKind.CacheMiss);
        Assert.InRange(r.Count(EventKind.CacheHit), 740, 860);
        Assert.Equal(misses, r.Summary.Nodes[3].Arrivals);
    }

    [Fact]
    public void Event_limit_stops_the_run_with_partial_buckets()
    {
        RunRecorder r = RunRecorder.Run_(Example("ecommerce"), options: new SimulationOptions { MaxEvents = 10_000 }, scenarioId: "s-steady");
        Assert.Equal("EventLimitReached", r.Summary.Status);
        Assert.Equal(10_000, r.Summary.ProcessedEvents);
        int lastSecond = r.NodeRows.Max(row => row[0]);
        Assert.Equal(r.Summary.VirtualTimeMicros / 1_000_000, lastSecond);
    }

    private static string Json(SimulationSummary summary) =>
        System.Text.Json.JsonSerializer.Serialize(summary, SimulationJsonContext.Default.SimulationSummary);

    [Fact]
    public void Unknown_scenario_is_a_setup_error() =>
        Assert.Throws<SimulationSetupException>(() => new SimulationRun(Example("ecommerce"), "missing"));

    [Fact]
    public void Invalid_options_are_rejected() =>
        Assert.Throws<ArgumentOutOfRangeException>(() => new SimulationRun(Example("ecommerce"), null, new SimulationOptions { MaxEvents = 0 }));
}
