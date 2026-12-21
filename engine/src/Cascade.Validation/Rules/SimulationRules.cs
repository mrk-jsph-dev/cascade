using static System.FormattableString;

namespace Cascade.Validation.Rules;

internal sealed class NoTrafficRule() : ValidationRule(
    "CAS-E101",
    "Active scenario has no traffic",
    RuleScope.Simulation,
    IssueSeverity.Error,
    "The simulation is driven entirely by traffic profiles; a scenario without one has nothing to simulate.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        SimulationSettings simulation = context.Document.Simulation;
        Scenario? active = simulation.Scenarios.FirstOrDefault(s => s.Id == simulation.ActiveScenarioId);
        if (simulation.Scenarios.Count == 0)
        {
            report.AddForNode("The document has no simulation scenario.", null, "/simulation/scenarios");
            return;
        }

        if (active is null)
        {
            report.AddForNode("No scenario is selected as the active scenario.", null, "/simulation/activeScenarioId");
            return;
        }

        if (active.Traffic.Count > 0)
        {
            return;
        }

        int index = IndexOf(simulation.Scenarios, active);
        bool hasSource = context.Document.Nodes.Any(n => n is TrafficSourceNode);
        report.AddForNode(
            hasSource
                ? $"Scenario {active.Name} sends no traffic."
                : $"Scenario {active.Name} sends no traffic, and the architecture has no traffic source to send it from.",
            null,
            Invariant($"/simulation/scenarios/{index}/traffic"),
            hasSource ? RuleReport.Fix("Add steady traffic", FixCommands.AddScenarioTraffic, ("scenarioId", active.Id)) : null);
    }

    private static int IndexOf(IReadOnlyList<Scenario> scenarios, Scenario scenario)
    {
        for (int i = 0; i < scenarios.Count; i++)
        {
            if (ReferenceEquals(scenarios[i], scenario))
            {
                return i;
            }
        }

        return -1;
    }
}

internal sealed class DistributionRule() : ValidationRule(
    "CAS-E102",
    "Invalid latency distribution",
    RuleScope.Simulation,
    IssueSeverity.Error,
    "A latency range needs its minimum at or below its maximum, and a log-normal latency needs a median above zero that is at or below its 99th percentile. Otherwise the simulation cannot pick a value.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        CascadeDocument doc = context.Document;
        for (int n = 0; n < doc.Nodes.Count; n++)
        {
            Node node = doc.Nodes[n];
            string sim = Invariant($"/nodes/{n}/sim");
            switch (node)
            {
                case GatewayNode g:
                    Check(report, g.Sim.Latency, node.Name, "latency", node.Id, null, $"{sim}/latency");
                    break;
                case ServiceNode s:
                    Check(report, s.Sim.ProcessingTime, node.Name, "processing time", node.Id, null, $"{sim}/processingTime");
                    break;
                case WorkerNode w:
                    Check(report, w.Sim.ProcessingTime, node.Name, "processing time", node.Id, null, $"{sim}/processingTime");
                    break;
                case BrokerNode b:
                    Check(report, b.Sim.DeliveryLatency, node.Name, "delivery latency", node.Id, null, $"{sim}/deliveryLatency");
                    break;
                case DatabaseNode d:
                    Check(report, d.Sim.ReadLatency, node.Name, "read latency", node.Id, null, $"{sim}/readLatency");
                    Check(report, d.Sim.WriteLatency, node.Name, "write latency", node.Id, null, $"{sim}/writeLatency");
                    break;
                case CacheNode c:
                    Check(report, c.Sim.Latency, node.Name, "latency", node.Id, null, $"{sim}/latency");
                    break;
                case ExternalNode x:
                    Check(report, x.Sim.Latency, node.Name, "latency", node.Id, null, $"{sim}/latency");
                    break;
            }
        }

        for (int e = 0; e < doc.Edges.Count; e++)
        {
            Edge edge = doc.Edges[e];
            if (EdgeSimOf(edge).NetworkLatency is { } latency)
            {
                Check(report, latency, context.EdgeLabel(edge), "network latency", null, edge.Id, $"{ValidationContext.EdgePath(e)}/sim/networkLatency");
            }
        }
    }

    // Draft and uses connections carry no simulation parameters; an empty set leaves nothing to check.
    private static readonly EdgeSim DraftSim = new();

    internal static EdgeSim EdgeSimOf(Edge edge) => edge switch
    {
        HttpEdge http => http.Sim,
        PublishEdge publish => publish.Sim,
        ConsumeEdge consume => consume.Sim,
        PersistenceEdge persistence => persistence.Sim,
        CacheEdge cache => cache.Sim,
        DraftEdge or UsesEdge => DraftSim,
        _ => throw new ArgumentOutOfRangeException(nameof(edge), edge.GetType().Name, "Unknown edge type."),
    };

    private static void Check(RuleReport report, Distribution distribution, string owner, string what, string? nodeId, string? edgeId, string path)
    {
        string? problem = distribution switch
        {
            UniformDistribution u when u.MinUs > u.MaxUs => Invariant($"its minimum ({u.MinUs} µs) exceeds its maximum ({u.MaxUs} µs)"),
            LogNormalDistribution l when l.P50Us <= 0 => "its median must be greater than zero",
            LogNormalDistribution l when l.P99Us < l.P50Us => Invariant($"its p99 ({l.P99Us} µs) is below its median ({l.P50Us} µs)"),
            _ => null,
        };
        if (problem is not null)
        {
            report.Add($"The {what} of {owner} is invalid: {problem}.", new IssueTarget { NodeId = nodeId, EdgeId = edgeId, Path = path });
        }
    }
}

internal sealed class ProbabilityRule() : ValidationRule(
    "CAS-E103",
    "Probability out of range",
    RuleScope.Simulation,
    IssueSeverity.Error,
    "Probabilities are fractions between 0 and 1.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        CascadeDocument doc = context.Document;
        for (int n = 0; n < doc.Nodes.Count; n++)
        {
            Node node = doc.Nodes[n];
            string sim = Invariant($"/nodes/{n}/sim");
            (double? value, string field) = node switch
            {
                ServiceNode s => (s.Sim.ErrorProbability, "errorProbability"),
                WorkerNode w => (w.Sim.ErrorProbability, "errorProbability"),
                ExternalNode x => (x.Sim.ErrorProbability, "errorProbability"),
                CacheNode c => (c.Sim.HitProbability, "hitProbability"),
                _ => ((double?)null, string.Empty),
            };
            if (value is { } p && !InRange(p))
            {
                report.AddForNode($"{node.Name} has a probability of {p.ToString(System.Globalization.CultureInfo.InvariantCulture)}; it must be between 0 and 1.", node.Id, $"{sim}/{field}");
            }
        }

        for (int e = 0; e < doc.Edges.Count; e++)
        {
            Edge edge = doc.Edges[e];
            if (DistributionRule.EdgeSimOf(edge).DropProbability is { } drop && !InRange(drop))
            {
                report.AddForEdge($"{context.EdgeLabel(edge)} has a drop probability outside 0–1.", edge.Id, $"{ValidationContext.EdgePath(e)}/sim/dropProbability");
            }
        }

        for (int s = 0; s < doc.Simulation.Scenarios.Count; s++)
        {
            Scenario scenario = doc.Simulation.Scenarios[s];
            for (int f = 0; f < scenario.Faults.Count; f++)
            {
                if (scenario.Faults[f] is ErrorRateFault errors && !InRange(errors.Probability))
                {
                    report.AddForNode($"Fault \"{errors.Id}\" in {scenario.Name} has an error probability outside 0–1.", null, Invariant($"/simulation/scenarios/{s}/faults/{f}/probability"));
                }
            }
        }
    }

    private static bool InRange(double value) => value is >= 0 and <= 1;
}

internal sealed class FaultWindowRule() : ValidationRule(
    "CAS-E104",
    "Fault starts after the scenario ends",
    RuleScope.Simulation,
    IssueSeverity.Error,
    "A fault that starts at or after the end of its scenario never takes effect.")
{
    public override void Evaluate(ValidationContext context, RuleReport report) =>
        FaultWindows.Report(context, report, startsAfterEnd: true);
}

internal sealed class FaultTargetKindRule() : ValidationRule(
    "CAS-E105",
    "Fault targets the wrong kind of component",
    RuleScope.Simulation,
    IssueSeverity.Error,
    "Broker delays apply to brokers, database slowdowns to databases, and no fault applies to a traffic source (which models clients rather than infrastructure) or to a draft connection (which is not simulated).")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        CascadeDocument doc = context.Document;
        for (int s = 0; s < doc.Simulation.Scenarios.Count; s++)
        {
            Scenario scenario = doc.Simulation.Scenarios[s];
            for (int f = 0; f < scenario.Faults.Count; f++)
            {
                Fault fault = scenario.Faults[f];
                if (FaultTargets.Of(fault).EdgeId is { } edgeId && context.FindEdge(edgeId) is { } target and (DraftEdge or UsesEdge))
                {
                    string what = target is DraftEdge ? "draft connections" : "uses relationships";
                    report.AddForEdge($"Fault \"{fault.Id}\" in {scenario.Name} targets {context.EdgeLabel(target)}, but {what} are not simulated.", target.Id, Invariant($"/simulation/scenarios/{s}/faults/{f}"));
                    continue;
                }

                if (FaultTargets.Of(fault).NodeId is not { } nodeId || context.FindNode(nodeId) is not { } node)
                {
                    continue;
                }

                string? problem = (fault, node) switch
                {
                    (_, TrafficSourceNode) => "traffic sources cannot fail",
                    (_, DescriptiveNode) => "that kind of component is not simulated",
                    (BrokerDelayFault, not BrokerNode) => "broker delays apply only to message brokers",
                    (DatabaseSlowdownFault, not DatabaseNode) => "slowdowns apply only to databases",
                    _ => null,
                };
                if (problem is not null)
                {
                    report.AddForNode($"Fault \"{fault.Id}\" in {scenario.Name} targets {node.Name}, but {problem}.", node.Id, Invariant($"/simulation/scenarios/{s}/faults/{f}"));
                }
            }
        }
    }
}

internal sealed class FaultPastEndRule() : ValidationRule(
    "CAS-W101",
    "Fault outlasts the scenario",
    RuleScope.Simulation,
    IssueSeverity.Warning,
    "A fault that would end after the scenario is cut off, so its recovery is never observed.")
{
    public override void Evaluate(ValidationContext context, RuleReport report) =>
        FaultWindows.Report(context, report, startsAfterEnd: false);
}

internal sealed class ZeroTrafficRule() : ValidationRule(
    "CAS-W102",
    "Traffic profile sends no requests",
    RuleScope.Simulation,
    IssueSeverity.Warning,
    "A profile whose rates are all zero generates no load.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        IReadOnlyList<Scenario> scenarios = context.Document.Simulation.Scenarios;
        for (int s = 0; s < scenarios.Count; s++)
        {
            for (int t = 0; t < scenarios[s].Traffic.Count; t++)
            {
                bool silent = scenarios[s].Traffic[t].Pattern switch
                {
                    ConstantTraffic c => c.Rps == 0,
                    RampTraffic r => r.FromRps == 0 && r.ToRps == 0,
                    StepTraffic st => st.FromRps == 0 && st.ToRps == 0,
                    BurstTraffic b => b.BaseRps == 0 && (b.BurstRps == 0 || b.BurstMs == 0),
                    PoissonTraffic p => p.MeanRps == 0,
                    _ => false,
                };
                if (silent)
                {
                    report.AddForNode($"Traffic profile \"{scenarios[s].Traffic[t].Id}\" in {scenarios[s].Name} has a rate of zero.", scenarios[s].Traffic[t].SourceNodeId, Invariant($"/simulation/scenarios/{s}/traffic/{t}/pattern"));
                }
            }
        }
    }
}

/// <summary>Fault windows compared with their scenario's duration.</summary>
internal static class FaultWindows
{
    public static void Report(ValidationContext context, RuleReport report, bool startsAfterEnd)
    {
        IReadOnlyList<Scenario> scenarios = context.Document.Simulation.Scenarios;
        for (int s = 0; s < scenarios.Count; s++)
        {
            Scenario scenario = scenarios[s];
            for (int f = 0; f < scenario.Faults.Count; f++)
            {
                Fault fault = scenario.Faults[f];
                (int start, int duration) = FaultTargets.Window(fault);
                string path = Invariant($"/simulation/scenarios/{s}/faults/{f}");
                string? nodeId = FaultTargets.Of(fault).NodeId;
                if (startsAfterEnd && start >= scenario.DurationMs)
                {
                    report.AddForNode(Invariant($"Fault \"{fault.Id}\" starts at {start} ms, but {scenario.Name} lasts {scenario.DurationMs} ms."), nodeId, $"{path}/startMs");
                }
                else if (!startsAfterEnd && start < scenario.DurationMs && (long)start + duration > scenario.DurationMs)
                {
                    report.AddForNode(Invariant($"Fault \"{fault.Id}\" runs until {(long)start + duration} ms, after {scenario.Name} ends at {scenario.DurationMs} ms."), nodeId, $"{path}/durationMs");
                }
            }
        }
    }
}

internal sealed class DraftNotSimulatedRule() : ValidationRule(
    "CAS-W103",
    "Draft connection is not simulated",
    RuleScope.Simulation,
    IssueSeverity.Warning,
    "A draft connection has no protocol or behavior, so nothing travels over it in a run. Results describe only the confirmed connections.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        for (int e = 0; e < context.Document.Edges.Count; e++)
        {
            if (context.Document.Edges[e] is DraftEdge draft)
            {
                report.AddForEdge($"{context.EdgeLabel(draft)} is a draft and carries nothing in the simulation.", draft.Id, ValidationContext.EdgePath(e));
            }
        }
    }
}
