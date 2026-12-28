using static System.FormattableString;

namespace Cascade.Validation.Rules;

internal sealed class DuplicateIdRule() : ValidationRule(
    "CAS-E001",
    "Duplicate id",
    RuleScope.Model,
    IssueSeverity.Error,
    "Ids identify entities across the document; a duplicate makes every reference to it ambiguous.",
    null)
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        CascadeDocument doc = context.Document;
        Check(report, doc.Nodes, n => n.Id, "/nodes", "component");
        Check(report, doc.Edges, e => e.Id, "/edges", "connection");
        Check(report, doc.Groups, g => g.Id, "/groups", "group");
        Check(report, doc.Contracts, c => c.Id, "/contracts", "contract");
        Check(report, doc.Simulation.Scenarios, s => s.Id, "/simulation/scenarios", "scenario");
        for (int n = 0; n < doc.Nodes.Count; n++)
        {
            Node node = doc.Nodes[n];
            if (node is BrokerNode broker)
            {
                Check(report, broker.Spec.Channels, c => c.Id, Invariant($"/nodes/{n}/spec/channels"), "channel", node.Id);
            }

            Check(report, ValidationContext.OperationsOf(node), o => o.Id, Invariant($"/nodes/{n}/spec/operations"), "operation", node.Id);
        }

        for (int s = 0; s < doc.Simulation.Scenarios.Count; s++)
        {
            Scenario scenario = doc.Simulation.Scenarios[s];
            Check(report, scenario.Traffic, t => t.Id, Invariant($"/simulation/scenarios/{s}/traffic"), "traffic profile");
            Check(report, scenario.Faults, f => f.Id, Invariant($"/simulation/scenarios/{s}/faults"), "fault");
        }

        Delivery delivery = doc.Design.Delivery;
        Check(report, delivery.Environments, e => e.Id, "/design/delivery/environments", "environment");
        Check(report, delivery.Pipeline.Stages, s => s.Id, "/design/delivery/pipeline/stages", "pipeline stage");
        for (int s = 0; s < delivery.Pipeline.Stages.Count; s++)
        {
            Check(report, delivery.Pipeline.Stages[s].Steps, step => step.Id, Invariant($"/design/delivery/pipeline/stages/{s}/steps"), "pipeline step");
        }

        Check(report, delivery.Services, x => x.Id, "/design/delivery/services", "cloud service");
        Check(report, delivery.Connections, c => c.Id, "/design/delivery/connections", "cloud connection");
        var hosted = new HashSet<string>(StringComparer.Ordinal);
        foreach (HostingResource resource in HostingResource.Of(delivery))
        {
            if (!hosted.Add(resource.NodeId))
            {
                report.AddForNode($"Hosting is set twice for component \"{resource.NodeId}\".", resource.NodeId, Invariant($"/design/delivery/services/{resource.ServiceIndex}/nodeIds"));
            }
        }
    }

    private static void Check<T>(RuleReport report, IReadOnlyList<T> items, Func<T, string> id, string basePath, string what, string? nodeId = null)
    {
        var seen = new HashSet<string>(StringComparer.Ordinal);
        for (int i = 0; i < items.Count; i++)
        {
            if (!seen.Add(id(items[i])))
            {
                report.AddForNode($"Another {what} already uses the id \"{id(items[i])}\".", nodeId, Invariant($"{basePath}/{i}/id"));
            }
        }
    }
}

internal sealed class DanglingReferenceRule() : ValidationRule(
    "CAS-E002",
    "Missing reference",
    RuleScope.Model,
    IssueSeverity.Error,
    "Every reference must resolve to an existing entity of the right kind, or simulation and the plan package cannot interpret it.",
    null)
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        CascadeDocument doc = context.Document;
        var groupIds = new HashSet<string>(doc.Groups.Select(g => g.Id), StringComparer.Ordinal);

        for (int n = 0; n < doc.Nodes.Count; n++)
        {
            Node node = doc.Nodes[n];
            if (node.GroupId is { } groupId && !groupIds.Contains(groupId))
            {
                report.AddForNode($"{node.Name} belongs to group \"{groupId}\", which does not exist.", node.Id, Invariant($"/nodes/{n}/groupId"));
            }

            if (node is TrafficSourceNode { Spec.OperationId: { } target }
                && !context.Operations.Any(o => o.Operation.Id == target))
            {
                report.AddForNode($"{node.Name} targets operation \"{target}\", which does not exist.", node.Id, Invariant($"/nodes/{n}/spec/operationId"));
            }
        }

        for (int e = 0; e < doc.Edges.Count; e++)
        {
            Edge edge = doc.Edges[e];
            CheckEndpoint(context, report, edge, e, "source", ValidationContext.SourceNodeId(edge), edge is ConsumeEdge consume ? consume.Source.ChannelId : null);
            CheckEndpoint(context, report, edge, e, "target", ValidationContext.TargetNodeId(edge), edge is PublishEdge publish ? publish.Target.ChannelId : null);
        }

        foreach (OperationRef op in context.Operations)
        {
            string nodeId = op.Node.Id;
            switch (op.Operation.Trigger)
            {
                case HttpTrigger http:
                    CheckContract(context, report, http.RequestContractId, nodeId, $"{op.Path}/trigger/requestContractId", op.DisplayName);
                    CheckContract(context, report, http.ResponseContractId, nodeId, $"{op.Path}/trigger/responseContractId", op.DisplayName);
                    break;
                case MessageTrigger message:
                    if (context.FindEdge(message.EdgeId) is null)
                    {
                        report.AddForNode($"{op.DisplayName} is triggered by connection \"{message.EdgeId}\", which does not exist.", nodeId, $"{op.Path}/trigger/edgeId");
                    }

                    CheckContract(context, report, message.ContractId, nodeId, $"{op.Path}/trigger/contractId", op.DisplayName);
                    break;
            }

            for (int s = 0; s < op.Operation.Steps.Count; s++)
            {
                OperationStep step = op.Operation.Steps[s];
                string stepPath = Invariant($"{op.Path}/steps/{s}");
                Edge? edge = context.FindEdge(step.EdgeId);
                if (edge is null)
                {
                    report.AddForNode($"Step {s + 1} of {op.DisplayName} uses connection \"{step.EdgeId}\", which does not exist.", nodeId, $"{stepPath}/edgeId");
                    continue;
                }

                if (step is CallStep { OperationId: { } called } && edge is HttpEdge http
                    && context.FindNode(http.Target.NodeId) is { } calledNode
                    && context.FindOperation(calledNode.Id, called) is null)
                {
                    report.AddForNode($"Step {s + 1} of {op.DisplayName} calls operation \"{called}\", which {calledNode.Name} does not have.", nodeId, $"{stepPath}/operationId");
                }

                if (step is PublishStep publishStep)
                {
                    CheckContract(context, report, publishStep.ContractId, nodeId, $"{stepPath}/contractId", op.DisplayName);
                }
            }
        }

        for (int c = 0; c < doc.Contracts.Count; c++)
        {
            Contract contract = doc.Contracts[c];
            for (int f = 0; f < contract.Fields.Count; f++)
            {
                ContractField field = contract.Fields[f];
                string path = Invariant($"/contracts/{c}/fields/{f}/refContractId");
                if (field.Type == FieldType.Ref && (field.RefContractId is null || context.FindContract(field.RefContractId) is null))
                {
                    report.AddForNode($"Field {contract.Name}.{field.Name} refers to contract \"{field.RefContractId}\", which does not exist.", null, path);
                }
                else if (field.Type != FieldType.Ref && field.RefContractId is not null)
                {
                    report.AddForNode($"Field {contract.Name}.{field.Name} names a contract but is not a reference field.", null, path);
                }
            }
        }

        CheckLayout(context, report, groupIds);
        CheckSimulation(context, report);
        CheckImplementation(context, report);
        CheckDelivery(context, report, groupIds);
    }

    private static void CheckEndpoint(ValidationContext context, RuleReport report, Edge edge, int index, string end, string nodeId, string? channelId)
    {
        string path = $"{ValidationContext.EdgePath(index)}/{end}";
        if (context.FindNode(nodeId) is null)
        {
            report.AddForEdge($"Connection \"{edge.Id}\" has a {end} component \"{nodeId}\" that does not exist.", edge.Id, $"{path}/nodeId");
        }
        else if (channelId is not null && context.FindChannel(nodeId, channelId) is null)
        {
            report.AddForEdge($"Connection {context.EdgeLabel(edge)} uses channel \"{channelId}\", which does not exist on that broker.", edge.Id, $"{path}/channelId");
        }
    }

    private static void CheckContract(ValidationContext context, RuleReport report, string? contractId, string nodeId, string path, string owner)
    {
        if (contractId is not null && context.FindContract(contractId) is null)
        {
            report.AddForNode($"{owner} uses contract \"{contractId}\", which does not exist.", nodeId, path);
        }
    }

    private static void CheckLayout(ValidationContext context, RuleReport report, HashSet<string> groupIds)
    {
        var serviceIds = new HashSet<string>(context.Document.Design.Delivery.Services.Select(x => x.Id), StringComparer.Ordinal);
        var stageIds = new HashSet<string>(context.Document.Design.Delivery.Pipeline.Stages.Select(x => x.Id), StringComparer.Ordinal);
        for (int p = 0; p < context.Document.Pages.Count; p++)
        {
            Page page = context.Document.Pages[p];
            Layout layout = page.Layout;
            for (int i = 0; i < layout.Nodes.Count; i++)
            {
                if (context.FindNode(layout.Nodes[i].NodeId) is null)
                {
                    report.AddForNode($"Page {page.Name} positions component \"{layout.Nodes[i].NodeId}\", which does not exist.", null, Invariant($"/pages/{p}/layout/nodes/{i}/nodeId"));
                }
            }

            for (int i = 0; i < layout.Groups.Count; i++)
            {
                if (!groupIds.Contains(layout.Groups[i].GroupId))
                {
                    report.AddForNode($"Page {page.Name} sizes group \"{layout.Groups[i].GroupId}\", which does not exist.", null, Invariant($"/pages/{p}/layout/groups/{i}/groupId"));
                }
            }

            for (int i = 0; i < (layout.Services?.Count ?? 0); i++)
            {
                if (!serviceIds.Contains(layout.Services![i].ServiceId))
                {
                    report.AddForNode($"Page {page.Name} positions cloud service \"{layout.Services[i].ServiceId}\", which does not exist.", null, Invariant($"/pages/{p}/layout/services/{i}/serviceId"));
                }
            }

            for (int i = 0; i < (layout.Stages?.Count ?? 0); i++)
            {
                if (!stageIds.Contains(layout.Stages![i].StageId))
                {
                    report.AddForNode($"Page {page.Name} positions pipeline stage \"{layout.Stages[i].StageId}\", which does not exist.", null, Invariant($"/pages/{p}/layout/stages/{i}/stageId"));
                }
            }
        }
    }

    private static void CheckSimulation(ValidationContext context, RuleReport report)
    {
        SimulationSettings simulation = context.Document.Simulation;
        if (simulation.ActiveScenarioId is { } active && !simulation.Scenarios.Any(s => s.Id == active))
        {
            report.AddForNode($"The active scenario \"{active}\" does not exist.", null, "/simulation/activeScenarioId");
        }

        for (int s = 0; s < simulation.Scenarios.Count; s++)
        {
            Scenario scenario = simulation.Scenarios[s];
            for (int t = 0; t < scenario.Traffic.Count; t++)
            {
                string sourceId = scenario.Traffic[t].SourceNodeId;
                if (context.FindNode(sourceId) is not TrafficSourceNode)
                {
                    report.AddForNode($"Scenario {scenario.Name} sends traffic from \"{sourceId}\", which is not a traffic source.", null, Invariant($"/simulation/scenarios/{s}/traffic/{t}/sourceNodeId"));
                }
            }

            for (int f = 0; f < scenario.Faults.Count; f++)
            {
                Fault fault = scenario.Faults[f];
                string path = Invariant($"/simulation/scenarios/{s}/faults/{f}");
                (string? nodeId, string? edgeId) = FaultTargets.Of(fault);
                if (nodeId is not null && context.FindNode(nodeId) is null)
                {
                    report.AddForNode($"Fault \"{fault.Id}\" in {scenario.Name} targets component \"{nodeId}\", which does not exist.", null, path);
                }

                if (edgeId is not null && context.FindEdge(edgeId) is null)
                {
                    report.AddForNode($"Fault \"{fault.Id}\" in {scenario.Name} targets connection \"{edgeId}\", which does not exist.", null, path);
                }
            }
        }
    }

    private static void CheckImplementation(ValidationContext context, RuleReport report)
    {
        ImplementationSettings implementation = context.Document.Implementation;
        for (int i = 0; i < implementation.Overrides.Count; i++)
        {
            if (context.FindNode(implementation.Overrides[i].NodeId) is null)
            {
                report.AddForNode($"An implementation override names component \"{implementation.Overrides[i].NodeId}\", which does not exist.", null, Invariant($"/implementation/overrides/{i}/nodeId"));
            }
        }

        for (int i = 0; i < implementation.Deployment.Mapping.Count; i++)
        {
            if (context.FindNode(implementation.Deployment.Mapping[i].NodeId) is null)
            {
                report.AddForNode($"A deployment mapping names component \"{implementation.Deployment.Mapping[i].NodeId}\", which does not exist.", null, Invariant($"/implementation/deployment/mapping/{i}/nodeId"));
            }
        }
    }

    private static void CheckDelivery(ValidationContext context, RuleReport report, HashSet<string> groupIds)
    {
        Delivery delivery = context.Document.Design.Delivery;
        var environments = new HashSet<string>(delivery.Environments.Select(e => e.Id), StringComparer.Ordinal);
        var stages = new HashSet<string>(delivery.Pipeline.Stages.Select(s => s.Id), StringComparer.Ordinal);
        foreach (HostingResource resource in HostingResource.Of(delivery))
        {
            if (context.FindNode(resource.NodeId) is null)
            {
                report.AddForNode($"Hosting is set for component \"{resource.NodeId}\", which does not exist.", null, Invariant($"/design/delivery/services/{resource.ServiceIndex}/nodeIds"));
            }
        }

        for (int i = 0; i < delivery.Services.Count; i++)
        {
            if (delivery.Services[i].GroupId is { } groupId && !groupIds.Contains(groupId))
            {
                report.AddForNode($"A cloud service belongs to group \"{groupId}\", which does not exist.", null, Invariant($"/design/delivery/services/{i}/groupId"));
            }

            for (int e = 0; e < delivery.Services[i].Environments.Count; e++)
            {
                if (!environments.Contains(delivery.Services[i].Environments[e].EnvironmentId))
                {
                    report.AddForNode("A cloud service describes an environment that does not exist.", null, Invariant($"/design/delivery/services/{i}/environments/{e}/environmentId"));
                }
            }
        }

        var services = new HashSet<string>(delivery.Services.Select(x => x.Id), StringComparer.Ordinal);
        for (int c = 0; c < delivery.Connections.Count; c++)
        {
            if (!services.Contains(delivery.Connections[c].From) || !services.Contains(delivery.Connections[c].To))
            {
                report.AddForNode("A cloud connection names a service that does not exist.", null, Invariant($"/design/delivery/connections/{c}"));
            }
        }

        for (int s = 0; s < delivery.Pipeline.Stages.Count; s++)
        {
            PipelineStage stage = delivery.Pipeline.Stages[s];
            for (int d = 0; d < stage.DependsOn.Count; d++)
            {
                if (!stages.Contains(stage.DependsOn[d]))
                {
                    report.AddForNode($"Stage {stage.Name} waits for stage \"{stage.DependsOn[d]}\", which does not exist.", null, Invariant($"/design/delivery/pipeline/stages/{s}/dependsOn/{d}"));
                }
            }

            if (stage.EnvironmentId is { } environmentId && !environments.Contains(environmentId))
            {
                report.AddForNode($"Stage {stage.Name} deploys to environment \"{environmentId}\", which does not exist.", null, Invariant($"/design/delivery/pipeline/stages/{s}/environmentId"));
            }

            if (stage.GroupId is { } groupId && !groupIds.Contains(groupId))
            {
                report.AddForNode($"Stage {stage.Name} belongs to group \"{groupId}\", which does not exist.", null, Invariant($"/design/delivery/pipeline/stages/{s}/groupId"));
            }

            if (stage.RunsOn?.Any(kind => delivery.Pipeline.Triggers?.Any(t => t.Kind == kind) != true) == true)
            {
                report.AddForNode($"Stage {stage.Name} runs for something that does not start the pipeline.", null, Invariant($"/design/delivery/pipeline/stages/{s}/runsOn"));
            }

            for (int t = 0; t < stage.Steps.Count; t++)
            {
                if (stage.Steps[t].NodeId is { } nodeId && context.FindNode(nodeId) is null)
                {
                    report.AddForNode($"A step of stage {stage.Name} is for component \"{nodeId}\", which does not exist.", null, Invariant($"/design/delivery/pipeline/stages/{s}/steps/{t}/nodeId"));
                }
            }
        }
    }
}

internal sealed class InvalidConnectionRule() : ValidationRule(
    "CAS-E003",
    "Invalid connection",
    RuleScope.Model,
    IssueSeverity.Error,
    "Each connection kind has a fixed meaning (HTTP call, publish, consume, database or cache access) that only certain components can take part in.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        for (int e = 0; e < context.Document.Edges.Count; e++)
        {
            Edge edge = context.Document.Edges[e];
            if (context.FindNode(ValidationContext.SourceNodeId(edge)) is { } source
                && context.FindNode(ValidationContext.TargetNodeId(edge)) is { } target
                && ConnectionRules.Check(ValidationContext.KindName(edge), source, target) is { } reason)
            {
                report.AddForEdge($"{context.EdgeLabel(edge)}: {reason}", edge.Id, ValidationContext.EdgePath(e));
            }
        }
    }
}

internal sealed class DuplicateSlugRule() : ValidationRule(
    "CAS-E004",
    "Duplicate slug",
    RuleScope.Model,
    IssueSeverity.Error,
    "Slugs name components in the plan package and in resource names of the reference files, so they must be unique.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        var seen = new Dictionary<string, Node>(StringComparer.Ordinal);
        for (int n = 0; n < context.Document.Nodes.Count; n++)
        {
            Node node = context.Document.Nodes[n];
            if (!seen.TryAdd(node.Slug, node))
            {
                report.AddForNode($"{node.Name} uses the slug \"{node.Slug}\", which {seen[node.Slug].Name} already uses.", node.Id, Invariant($"/nodes/{n}/slug"));
            }
        }
    }
}

internal sealed class SynchronousCycleRule() : ValidationRule(
    "CAS-E005",
    "Synchronous call cycle",
    RuleScope.Model,
    IssueSeverity.Error,
    "An operation that calls itself, directly or through other operations, never finishes: each request goes round the loop until it times out, keeping a worker busy at every step.")
{
    private enum Mark : byte
    {
        Unvisited,
        OnPath,
        Done,
    }

    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        IReadOnlyList<OperationRef> operations = context.Operations;
        var position = new Dictionary<OperationRef, int>(ReferenceEqualityComparer.Instance);
        for (int i = 0; i < operations.Count; i++)
        {
            position.Add(operations[i], i);
        }

        var marks = new Mark[operations.Count];
        var path = new List<OperationRef>();
        var cursor = new Stack<(OperationRef Op, int Step)>();
        for (int root = 0; root < operations.Count; root++)
        {
            if (marks[root] != Mark.Unvisited)
            {
                continue;
            }

            // Iterative depth-first search: the frame records the next step to examine, so deep
            // call chains do not consume the (small) WebAssembly native stack.
            cursor.Push((operations[root], 0));
            marks[root] = Mark.OnPath;
            path.Add(operations[root]);
            while (cursor.Count > 0)
            {
                (OperationRef op, int step) = cursor.Pop();
                IReadOnlyList<OperationStep> steps = op.Operation.Steps;
                if (step >= steps.Count)
                {
                    marks[position[op]] = Mark.Done;
                    path.RemoveAt(path.Count - 1);
                    continue;
                }

                cursor.Push((op, step + 1));
                if (steps[step] is not CallStep call || context.CalledOperation(op, call) is not { } callee)
                {
                    continue;
                }

                int calleeIndex = position[callee];
                if (marks[calleeIndex] == Mark.OnPath)
                {
                    int start = path.FindIndex(p => ReferenceEquals(p, callee));
                    string cycle = string.Join(" → ", path.Skip(start).Append(callee).Select(p => p.DisplayName));
                    report.AddForNode($"Synchronous calls form a cycle: {cycle}.", op.Node.Id, Invariant($"{op.Path}/steps/{step}"));
                }
                else if (marks[calleeIndex] == Mark.Unvisited)
                {
                    marks[calleeIndex] = Mark.OnPath;
                    path.Add(callee);
                    cursor.Push((callee, 0));
                }
            }
        }
    }
}

internal sealed class StepConnectionRule() : ValidationRule(
    "CAS-E006",
    "Step uses the wrong connection",
    RuleScope.Model,
    IssueSeverity.Error,
    "Each step must use a connection of its own component that fits what the step does: a call needs an HTTP connection, a publish a broker connection, a query a database connection, and a cache read or write a cache connection.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        foreach (OperationRef op in context.Operations)
        {
            for (int s = 0; s < op.Operation.Steps.Count; s++)
            {
                OperationStep step = op.Operation.Steps[s];
                if (context.FindEdge(step.EdgeId) is not { } edge)
                {
                    continue;
                }

                (bool kindMatches, string expected) = step switch
                {
                    CallStep => (edge is HttpEdge, "an HTTP"),
                    PublishStep => (edge is PublishEdge, "a publish"),
                    QueryStep => (edge is PersistenceEdge, "a database"),
                    _ => (edge is CacheEdge, "a cache"),
                };
                string path = Invariant($"{op.Path}/steps/{s}/edgeId");
                if (!kindMatches)
                {
                    report.AddForNode($"Step {s + 1} of {op.DisplayName} needs {expected} connection, but {context.EdgeLabel(edge)} is a {ValidationContext.KindName(edge)} connection.", op.Node.Id, path);
                }
                else if (ValidationContext.SourceNodeId(edge) != op.Node.Id)
                {
                    report.AddForNode($"Step {s + 1} of {op.DisplayName} uses {context.EdgeLabel(edge)}, which does not start at {op.Node.Name}.", op.Node.Id, path);
                }
            }
        }
    }
}

internal sealed class TriggerRule() : ValidationRule(
    "CAS-E007",
    "Trigger does not match its component",
    RuleScope.Model,
    IssueSeverity.Error,
    "Message-triggered operations run for messages arriving over one of their component's consume connections; workers have no HTTP endpoints.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        foreach (OperationRef op in context.Operations)
        {
            switch (op.Operation.Trigger)
            {
                case HttpTrigger when op.Node is WorkerNode:
                    report.AddForNode($"{op.DisplayName} has an HTTP trigger, but workers only process messages.", op.Node.Id, $"{op.Path}/trigger");
                    break;
                case MessageTrigger message when context.FindEdge(message.EdgeId) is { } edge
                    && (edge is not ConsumeEdge consume || consume.Target.NodeId != op.Node.Id):
                    report.AddForNode($"{op.DisplayName} is triggered by {context.EdgeLabel(edge)}, which is not a consume connection into {op.Node.Name}.", op.Node.Id, $"{op.Path}/trigger/edgeId");
                    break;
            }
        }
    }
}

internal sealed class ContractKindRule() : ValidationRule(
    "CAS-E008",
    "Contract of the wrong kind",
    RuleScope.Model,
    IssueSeverity.Error,
    "Messages use message contracts, while HTTP requests and responses use request, response or entity contracts. Mixing them up gives the contract the wrong role in the design.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        foreach (OperationRef op in context.Operations)
        {
            switch (op.Operation.Trigger)
            {
                case HttpTrigger http:
                    Check(context, report, op, http.RequestContractId, ContractKind.Request, $"{op.Path}/trigger/requestContractId", "request body");
                    Check(context, report, op, http.ResponseContractId, ContractKind.Response, $"{op.Path}/trigger/responseContractId", "response body");
                    break;
                case MessageTrigger message:
                    Check(context, report, op, message.ContractId, ContractKind.Message, $"{op.Path}/trigger/contractId", "message");
                    break;
            }

            for (int s = 0; s < op.Operation.Steps.Count; s++)
            {
                if (op.Operation.Steps[s] is PublishStep publish)
                {
                    Check(context, report, op, publish.ContractId, ContractKind.Message, Invariant($"{op.Path}/steps/{s}/contractId"), "published message");
                }
            }
        }
    }

    private static void Check(ValidationContext context, RuleReport report, OperationRef op, string? contractId, ContractKind expected, string path, string role)
    {
        if (contractId is null || context.FindContract(contractId) is not { } contract)
        {
            return;
        }

        bool ok = expected == ContractKind.Message
            ? contract.Kind == ContractKind.Message
            : contract.Kind == expected || contract.Kind == ContractKind.Entity;
        if (!ok)
        {
            string allowed = expected == ContractKind.Message ? "a message contract" : $"a {expected.ToString().ToLowerInvariant()} or entity contract";
            report.AddForNode($"{op.DisplayName} uses {contract.Name} ({contract.Kind.ToString().ToLowerInvariant()}) as its {role}; it needs {allowed}.", op.Node.Id, path);
        }
    }
}

internal sealed class DuplicateRouteRule() : ValidationRule(
    "CAS-E009",
    "Duplicate HTTP route",
    RuleScope.Model,
    IssueSeverity.Error,
    "A method and path can be served by only one operation, both within a service and across the services behind one gateway.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        CascadeDocument doc = context.Document;
        for (int n = 0; n < doc.Nodes.Count; n++)
        {
            Node node = doc.Nodes[n];
            var seen = new Dictionary<string, OperationRef>(StringComparer.Ordinal);
            foreach (OperationRef op in context.Operations.Where(o => ReferenceEquals(o.Node, node)))
            {
                if (op.Operation.Trigger is HttpTrigger http && !seen.TryAdd(RouteKey(http), op))
                {
                    report.AddForNode($"{op.DisplayName} and {seen[RouteKey(http)].Operation.Name} both handle {http.Method.ToString().ToUpperInvariant()} {http.Path}.", node.Id, $"{op.Path}/trigger/path");
                }
            }

            if (node is GatewayNode)
            {
                CheckGateway(context, report, node, n);
            }
        }
    }

    private static void CheckGateway(ValidationContext context, RuleReport report, Node gateway, int index)
    {
        var seen = new Dictionary<string, OperationRef>(StringComparer.Ordinal);
        var visitedTargets = new HashSet<string>(StringComparer.Ordinal);
        foreach (int e in context.OutgoingEdges(gateway.Id))
        {
            if (context.Document.Edges[e] is not HttpEdge http || !visitedTargets.Add(http.Target.NodeId))
            {
                continue;
            }

            foreach (OperationRef op in context.Operations.Where(o => o.Node.Id == http.Target.NodeId))
            {
                if (op.Operation.Trigger is HttpTrigger trigger
                    && !seen.TryAdd(RouteKey(trigger), op)
                    && seen[RouteKey(trigger)].Node.Id != op.Node.Id)
                {
                    report.AddForNode(
                        $"{gateway.Name} routes {trigger.Method.ToString().ToUpperInvariant()} {trigger.Path} to both {seen[RouteKey(trigger)].DisplayName} and {op.DisplayName}.",
                        gateway.Id,
                        ValidationContext.NodePath(index));
                }
            }
        }
    }

    private static string RouteKey(HttpTrigger trigger) => $"{trigger.Method} {trigger.Path.TrimEnd('/')}";
}

internal sealed class CallTargetRule() : ValidationRule(
    "CAS-E010",
    "Call target is not an HTTP operation",
    RuleScope.Model,
    IssueSeverity.Error,
    "A call can only reach an operation that answers HTTP requests. Message handlers run when messages arrive and cannot be called directly, and external APIs have no operations in the design.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        foreach (OperationRef op in context.Operations)
        {
            for (int s = 0; s < op.Operation.Steps.Count; s++)
            {
                if (op.Operation.Steps[s] is not CallStep call
                    || context.FindEdge(call.EdgeId) is not HttpEdge edge
                    || context.FindNode(edge.Target.NodeId) is not { } target)
                {
                    continue;
                }

                string path = Invariant($"{op.Path}/steps/{s}");
                if (call.OperationId is null && target is ServiceNode)
                {
                    report.AddForNode($"Step {s + 1} of {op.DisplayName} calls {target.Name} without naming the operation it calls.", op.Node.Id, path);
                }
                else if (call.OperationId is not null && target is ExternalNode)
                {
                    report.AddForNode($"Step {s + 1} of {op.DisplayName} names an operation on {target.Name}, but external dependencies have no modelled operations.", op.Node.Id, $"{path}/operationId");
                }
                else if (context.CalledOperation(op, call) is { Operation.Trigger: MessageTrigger } callee)
                {
                    report.AddForNode($"Step {s + 1} of {op.DisplayName} calls {callee.DisplayName}, which is triggered by messages, not HTTP.", op.Node.Id, $"{path}/operationId");
                }
            }
        }
    }
}

internal sealed class TrafficTargetRule() : ValidationRule(
    "CAS-E011",
    "Traffic source cannot reach its operation",
    RuleScope.Model,
    IssueSeverity.Error,
    "Simulated requests travel from the traffic source over its HTTP connection, through any gateways, to an operation that answers HTTP requests. If that path does not exist, the traffic goes nowhere.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        for (int n = 0; n < context.Document.Nodes.Count; n++)
        {
            if (context.Document.Nodes[n] is not TrafficSourceNode { Spec.OperationId: { } operationId } source)
            {
                continue;
            }

            OperationRef? reached = Reachable(context, source.Id).FirstOrDefault(o => o.Operation.Id == operationId);
            string path = Invariant($"/nodes/{n}/spec/operationId");
            if (reached is null)
            {
                if (context.Operations.Any(o => o.Operation.Id == operationId))
                {
                    report.AddForNode($"{source.Name} targets an operation on a component it is not connected to.", source.Id, path);
                }
            }
            else if (reached.Operation.Trigger is not HttpTrigger)
            {
                report.AddForNode($"{source.Name} targets {reached.DisplayName}, which is triggered by messages, not HTTP.", source.Id, path);
            }
        }
    }

    /// <summary>
    /// Operations reachable from a node over HTTP. Gateways forward every request to their HTTP
    /// targets, so the search passes through them and stops at the first service on each path.
    /// </summary>
    internal static IEnumerable<OperationRef> Reachable(ValidationContext context, string fromNodeId)
    {
        var visited = new HashSet<string>(StringComparer.Ordinal) { fromNodeId };
        var queue = new Queue<string>();
        queue.Enqueue(fromNodeId);
        while (queue.Count > 0)
        {
            string from = queue.Dequeue();
            foreach (int e in context.OutgoingEdges(from))
            {
                if (context.Document.Edges[e] is not HttpEdge http || !visited.Add(http.Target.NodeId))
                {
                    continue;
                }

                Node? target = context.FindNode(http.Target.NodeId);
                if (target is GatewayNode)
                {
                    queue.Enqueue(target.Id);
                }
                else if (target is not null)
                {
                    foreach (OperationRef op in context.Operations.Where(o => o.Node.Id == target.Id))
                    {
                        yield return op;
                    }
                }
            }
        }
    }
}

internal sealed class LimitsRule() : ValidationRule(
    "CAS-E012",
    "Document too large",
    RuleScope.Model,
    IssueSeverity.Error,
    "Size limits keep simulation and drawing the canvas fast enough to run in a browser tab without running out of memory.",
    null)
{
    public const int MaxNodes = 100;
    public const int MaxEdges = 300;
    public const int MaxGroups = 50;
    public const int MaxContracts = 200;

    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        CascadeDocument doc = context.Document;
        Check(report, doc.Nodes.Count, MaxNodes, "components", "/nodes");
        Check(report, doc.Edges.Count, MaxEdges, "connections", "/edges");
        Check(report, doc.Groups.Count, MaxGroups, "groups", "/groups");
        Check(report, doc.Contracts.Count, MaxContracts, "contracts", "/contracts");
    }

    private static void Check(RuleReport report, int count, int limit, string what, string path)
    {
        if (count > limit)
        {
            report.AddForNode(Invariant($"The document has {count} {what}; the limit is {limit}."), null, path);
        }
    }
}

internal sealed class DuplicateConnectionRule() : ValidationRule(
    "CAS-E013",
    "Duplicate connection",
    RuleScope.Model,
    IssueSeverity.Error,
    "Two connections of the same kind between the same components (and channel) are indistinguishable to steps and in the plan package.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        var seen = new HashSet<string>(StringComparer.Ordinal);
        for (int e = 0; e < context.Document.Edges.Count; e++)
        {
            Edge edge = context.Document.Edges[e];

            // Drafts are told apart by their stated intent, not by kind and endpoints.
            if (edge is DraftEdge)
            {
                continue;
            }

            string key = $"{ValidationContext.KindName(edge)}|{ValidationContext.SourceNodeId(edge)}|{ValidationContext.TargetNodeId(edge)}|{ValidationContext.ChannelId(edge)}";
            if (!seen.Add(key))
            {
                report.AddForEdge($"{context.EdgeLabel(edge)} duplicates another {ValidationContext.KindName(edge)} connection between the same components.", edge.Id, ValidationContext.EdgePath(e));
            }
        }
    }
}

internal sealed class ChannelWithoutPublisherRule() : ValidationRule(
    "CAS-W001",
    "Consumed channel has no publisher",
    RuleScope.Model,
    IssueSeverity.Warning,
    "Consumers of a channel nobody publishes to never receive a message.")
{
    public override void Evaluate(ValidationContext context, RuleReport report) =>
        ChannelUsage.Report(context, report, consumedWithoutPublisher: true);
}

internal sealed class ConsumeWithoutHandlerRule() : ValidationRule(
    "CAS-W002",
    "Consumed messages are not handled",
    RuleScope.Model,
    IssueSeverity.Warning,
    "A consume connection delivers messages to its component, which needs an operation triggered by that connection to process them.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        for (int e = 0; e < context.Document.Edges.Count; e++)
        {
            if (context.Document.Edges[e] is not ConsumeEdge consume
                || context.FindNode(consume.Target.NodeId) is not ServiceNode and not WorkerNode)
            {
                continue;
            }

            bool handled = context.Operations.Any(o => o.Node.Id == consume.Target.NodeId && o.Operation.Trigger is MessageTrigger m && m.EdgeId == consume.Id);
            if (!handled)
            {
                report.AddForEdge(
                    $"{context.EdgeLabel(consume)} delivers messages, but no operation of {context.FindNode(consume.Target.NodeId)!.Name} handles them.",
                    consume.Id,
                    ValidationContext.EdgePath(e),
                    RuleReport.Fix("Add a handler operation", FixCommands.AddMessageHandler, ("edgeId", consume.Id)));
            }
        }
    }
}

internal sealed class ChannelWithoutConsumerRule() : ValidationRule(
    "CAS-W003",
    "Queue has no consumer",
    RuleScope.Model,
    IssueSeverity.Warning,
    "Messages published to a queue nobody consumes accumulate until it overflows. A topic without subscriptions discards them instead, which is normal for events no one needs yet.")
{
    public override void Evaluate(ValidationContext context, RuleReport report) =>
        ChannelUsage.Report(context, report, consumedWithoutPublisher: false);
}

internal sealed class NoOperationsRule() : ValidationRule(
    "CAS-W004",
    "Component has no operations",
    RuleScope.Model,
    IssueSeverity.Warning,
    "Services and workers do their work in operations; without one, a component neither handles requests nor processes messages.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        for (int n = 0; n < context.Document.Nodes.Count; n++)
        {
            Node node = context.Document.Nodes[n];
            if (node is ServiceNode or WorkerNode && ValidationContext.OperationsOf(node).Count == 0)
            {
                report.AddForNode($"{node.Name} has no operations.", node.Id, Invariant($"/nodes/{n}/spec/operations"));
            }
        }
    }
}

internal sealed class UnusedConnectionRule() : ValidationRule(
    "CAS-W005",
    "Connection not used by any operation",
    RuleScope.Model,
    IssueSeverity.Warning,
    "Components send traffic only from the steps of their operations. A connection no step uses carries nothing in the simulation and has no described use in the plan.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        for (int e = 0; e < context.Document.Edges.Count; e++)
        {
            Edge edge = context.Document.Edges[e];
            if (edge is ConsumeEdge or DraftEdge || context.FindNode(ValidationContext.SourceNodeId(edge)) is not ServiceNode and not WorkerNode)
            {
                continue;
            }

            bool used = context.Operations.Any(o => o.Node.Id == ValidationContext.SourceNodeId(edge) && o.Operation.Steps.Any(s => s.EdgeId == edge.Id));
            if (!used)
            {
                report.AddForEdge($"No operation of {context.FindNode(ValidationContext.SourceNodeId(edge))!.Name} uses {context.EdgeLabel(edge)}.", edge.Id, ValidationContext.EdgePath(e));
            }
        }
    }
}

internal sealed class UnconnectedComponentRule() : ValidationRule(
    "CAS-W006",
    "Unconnected component",
    RuleScope.Model,
    IssueSeverity.Warning,
    "A component with no connections takes no part in the simulated system.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        if (context.Document.Nodes.Count < 2)
        {
            return;
        }

        for (int n = 0; n < context.Document.Nodes.Count; n++)
        {
            Node node = context.Document.Nodes[n];
            if (context.OutgoingEdges(node.Id).Count == 0 && context.IncomingEdges(node.Id).Count == 0)
            {
                report.AddForNode($"{node.Name} is not connected to anything.", node.Id, ValidationContext.NodePath(n));
            }
        }
    }
}

internal sealed class GatewayWithoutRoutesRule() : ValidationRule(
    "CAS-W007",
    "Gateway has no routes",
    RuleScope.Model,
    IssueSeverity.Warning,
    "A gateway's routes come from its outgoing HTTP connections; without one it rejects every request.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        for (int n = 0; n < context.Document.Nodes.Count; n++)
        {
            Node node = context.Document.Nodes[n];
            if (node is GatewayNode && !context.OutgoingEdges(node.Id).Any(e => context.Document.Edges[e] is HttpEdge))
            {
                report.AddForNode($"{node.Name} has no HTTP connection to a service.", node.Id, ValidationContext.NodePath(n));
            }
        }
    }
}

internal sealed class TrafficSourceTargetRule() : ValidationRule(
    "CAS-W008",
    "Traffic source has no target operation",
    RuleScope.Model,
    IssueSeverity.Warning,
    "A traffic source sends its simulated requests to one operation; until it names one, it generates no load.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        for (int n = 0; n < context.Document.Nodes.Count; n++)
        {
            if (context.Document.Nodes[n] is not TrafficSourceNode source)
            {
                continue;
            }

            if (!context.OutgoingEdges(source.Id).Any(e => context.Document.Edges[e] is HttpEdge))
            {
                report.AddForNode($"{source.Name} is not connected to a gateway or service.", source.Id, ValidationContext.NodePath(n));
            }
            else if (source.Spec.OperationId is null)
            {
                report.AddForNode($"{source.Name} does not name the operation its requests call.", source.Id, Invariant($"/nodes/{n}/spec"));
            }
        }
    }
}

/// <summary>Publisher and consumer counts per broker channel.</summary>
internal static class ChannelUsage
{
    public static void Report(ValidationContext context, RuleReport report, bool consumedWithoutPublisher)
    {
        CascadeDocument doc = context.Document;
        for (int n = 0; n < doc.Nodes.Count; n++)
        {
            if (doc.Nodes[n] is not BrokerNode broker)
            {
                continue;
            }

            for (int c = 0; c < broker.Spec.Channels.Count; c++)
            {
                Channel channel = broker.Spec.Channels[c];
                bool published = context.IncomingEdges(broker.Id).Any(e => doc.Edges[e] is PublishEdge p && p.Target.ChannelId == channel.Id);
                bool consumed = context.OutgoingEdges(broker.Id).Any(e => doc.Edges[e] is ConsumeEdge k && k.Source.ChannelId == channel.Id);
                string path = Invariant($"/nodes/{n}/spec/channels/{c}");
                if (consumedWithoutPublisher && consumed && !published)
                {
                    report.AddForNode($"Channel {channel.Name} on {broker.Name} is consumed, but nothing publishes to it.", broker.Id, path);
                }
                else if (!consumedWithoutPublisher && published && !consumed && channel.Type == ChannelType.Queue)
                {
                    report.AddForNode($"Channel {channel.Name} on {broker.Name} is a queue that receives messages, but nothing consumes them.", broker.Id, path);
                }
            }
        }
    }
}

/// <summary>The node and edge a fault refers to, whichever form the fault type uses.</summary>
internal static class FaultTargets
{
    public static (string? NodeId, string? EdgeId) Of(Fault fault) => fault switch
    {
        CrashFault crash => (crash.NodeId, null),
        LatencyFault latency => (latency.Target.NodeId, latency.Target.EdgeId),
        ErrorRateFault errorRate => (errorRate.Target.NodeId, errorRate.Target.EdgeId),
        PartitionFault partition => (null, partition.EdgeId),
        BrokerDelayFault delay => (delay.NodeId, null),
        DatabaseSlowdownFault slowdown => (slowdown.NodeId, null),
        _ => throw new ArgumentOutOfRangeException(nameof(fault), fault.GetType().Name, "Unknown fault type."),
    };

    public static (int StartMs, int DurationMs) Window(Fault fault) => fault switch
    {
        CrashFault f => (f.StartMs, f.DurationMs),
        LatencyFault f => (f.StartMs, f.DurationMs),
        ErrorRateFault f => (f.StartMs, f.DurationMs),
        PartitionFault f => (f.StartMs, f.DurationMs),
        BrokerDelayFault f => (f.StartMs, f.DurationMs),
        DatabaseSlowdownFault f => (f.StartMs, f.DurationMs),
        _ => throw new ArgumentOutOfRangeException(nameof(fault), fault.GetType().Name, "Unknown fault type."),
    };
}

internal sealed class DraftConnectionRule() : ValidationRule(
    "CAS-I001",
    "Draft connection",
    RuleScope.Model,
    IssueSeverity.Info,
    "A draft connection records that two components are related before deciding how. It is kept out of simulation and verified relationships until its meaning is chosen.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        for (int e = 0; e < context.Document.Edges.Count; e++)
        {
            if (context.Document.Edges[e] is DraftEdge draft)
            {
                report.AddForEdge($"{context.EdgeLabel(draft)} is a draft. Choose what it means when you are ready.", draft.Id, ValidationContext.EdgePath(e));
            }
        }
    }
}
