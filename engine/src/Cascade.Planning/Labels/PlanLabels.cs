using Cascade.Catalog;
using Cascade.Planning.References;

namespace Cascade.Planning.Labels;

/// <summary>
/// Display names for the design vocabulary. They match the web app's labels
/// (<c>studio/designLabels.ts</c>, <c>studio/connectionRules.ts</c>, <c>utils/architecturePreview.ts</c>); both are checked against
/// <c>packages/model/fixtures/readiness/labels.json</c>.
/// </summary>
public static class PlanLabels
{
    /// <summary>Technology capability.</summary>
    public static string Capability(CapabilityGroup capability) => capability switch
    {
        CapabilityGroup.LanguageFramework => "Language and framework",
        CapabilityGroup.ApiCommunication => "API style",
        CapabilityGroup.AsyncMessaging => "Messaging",
        CapabilityGroup.Database => "Database",
        CapabilityGroup.Cache => "Cache client",
        CapabilityGroup.Storage => "Storage",
        CapabilityGroup.Search => "Search",
        CapabilityGroup.Hosting => "Hosting",
        CapabilityGroup.DataAccess => "Data access",
        CapabilityGroup.Validation => "Request validation",
        CapabilityGroup.Authentication => "Authentication",
        CapabilityGroup.Resilience => "Resilience",
        CapabilityGroup.Observability => "Logging and telemetry",
        CapabilityGroup.Testing => "Testing",
        CapabilityGroup.ApiDocumentation => "API documentation",
        CapabilityGroup.AiModel => "AI model",
        _ => throw new ArgumentOutOfRangeException(nameof(capability)),
    };

    /// <summary>Engineering pattern.</summary>
    public static string Pattern(EngineeringPattern pattern) => pattern switch
    {
        EngineeringPattern.Timeout => "Timeout",
        EngineeringPattern.Retry => "Retry",
        EngineeringPattern.CircuitBreaker => "Circuit breaker",
        EngineeringPattern.Bulkhead => "Bulkhead",
        EngineeringPattern.DeadLetterQueue => "Dead-letter queue",
        EngineeringPattern.IdempotentConsumer => "Idempotent consumer",
        EngineeringPattern.TransactionalOutbox => "Transactional outbox",
        EngineeringPattern.Saga => "Saga",
        EngineeringPattern.RateLimiting => "Rate limiting",
        EngineeringPattern.CacheAside => "Cache-aside",
        EngineeringPattern.Cqrs => "CQRS",
        EngineeringPattern.EventSourcing => "Event sourcing",
        EngineeringPattern.Guardrails => "Guardrails",
        EngineeringPattern.HumanApproval => "Human approval",
        EngineeringPattern.LeastPrivilegeTools => "Least-privilege tools",
        EngineeringPattern.ModelFallback => "Model fallback",
        EngineeringPattern.TokenBudget => "Token budget",
        EngineeringPattern.EvaluationSuite => "Evaluation suite",
        EngineeringPattern.RetrievalAugmentedGeneration => "Retrieval-augmented generation",
        _ => throw new ArgumentOutOfRangeException(nameof(pattern)),
    };

    /// <summary>Quality attribute.</summary>
    public static string Quality(QualityDimension attribute) => attribute switch
    {
        QualityDimension.PerformanceScaling => "Scalability",
        QualityDimension.Reliability => "Reliability",
        QualityDimension.Observability => "Observability",
        QualityDimension.Security => "Security",
        QualityDimension.DataIntegrity => "Data consistency",
        QualityDimension.MaintainabilityTestability => "Maintainability",
        QualityDimension.OperationsCost => "Operations and cost",
        _ => throw new ArgumentOutOfRangeException(nameof(attribute)),
    };

    /// <summary>Application code organization.</summary>
    public static string Organization(ApplicationOrganization organization) => organization switch
    {
        ApplicationOrganization.VerticalSlice => "Vertical Slice",
        ApplicationOrganization.Layered => "Layered",
        ApplicationOrganization.Clean => "Clean Architecture",
        ApplicationOrganization.Hexagonal => "Hexagonal (ports and adapters)",
        ApplicationOrganization.Modular => "Modular",
        _ => throw new ArgumentOutOfRangeException(nameof(organization)),
    };

    /// <summary>Architecture style.</summary>
    public static string Style(ArchitectureStyle style) => style switch
    {
        ArchitectureStyle.EventDriven => "Event-driven",
        ArchitectureStyle.Microservices => "Microservices",
        ArchitectureStyle.ModularMonolith => "Modular monolith",
        _ => throw new ArgumentOutOfRangeException(nameof(style)),
    };

    /// <summary>Component kind.</summary>
    public static string NodeKind(Node node) => node switch
    {
        TrafficSourceNode => "Traffic source",
        GatewayNode => "API gateway",
        ServiceNode => "Service",
        WorkerNode => "Worker",
        BrokerNode => "Message broker",
        DatabaseNode => "Database",
        CacheNode => "Cache",
        ExternalNode => "External API",
        WebAppNode => "Web app",
        MobileAppNode => "Mobile app",
        FunctionNode => "Function",
        IdentityProviderNode => "Identity provider",
        ObjectStorageNode => "Object storage",
        CdnNode => "CDN",
        ModelProviderNode => "Model provider",
        ModelGatewayNode => "Model gateway",
        VectorIndexNode => "Vector index",
        AgentNode => "AI agent",
        ToolServerNode => "Tool server",
        CustomNode => "Custom component",
        _ => throw new ArgumentOutOfRangeException(nameof(node)),
    };

    /// <summary>The label of a connection whose meaning has not been chosen.</summary>
    public const string DraftLabel = "Draft";

    /// <summary>Connection kind.</summary>
    public static string EdgeKind(Edge edge) => edge switch
    {
        HttpEdge => "HTTP",
        PublishEdge => "Publish",
        ConsumeEdge => "Consume",
        PersistenceEdge => "SQL",
        CacheEdge => "Cache",
        DraftEdge => DraftLabel,
        UsesEdge => "Uses",
        _ => throw new ArgumentOutOfRangeException(nameof(edge)),
    };

    /// <summary>One of the designs of a project.</summary>
    public static string Area(DesignArea area) => area switch
    {
        DesignArea.Architecture => "Architecture",
        DesignArea.Cloud => "Cloud",
        DesignArea.Pipeline => "Pipeline",
        _ => throw new ArgumentOutOfRangeException(nameof(area)),
    };

    /// <summary>Deployment target.</summary>
    public static string Target(DeliveryTarget target) => target switch
    {
        DeliveryTarget.Azure => "Azure",
        DeliveryTarget.Aws => "AWS",
        DeliveryTarget.Gcp => "Google Cloud",
        _ => throw new ArgumentOutOfRangeException(nameof(target)),
    };

    /// <summary>Pipeline platform.</summary>
    public static string Platform(PipelinePlatform platform) => platform switch
    {
        PipelinePlatform.GitHubActions => "GitHub Actions",
        _ => throw new ArgumentOutOfRangeException(nameof(platform)),
    };

    /// <summary>Environment purpose.</summary>
    public static string Environment(EnvironmentKind kind) => kind switch
    {
        EnvironmentKind.Development => "Development",
        EnvironmentKind.Test => "Test",
        EnvironmentKind.Staging => "Staging",
        EnvironmentKind.Production => "Production",
        _ => throw new ArgumentOutOfRangeException(nameof(kind)),
    };

    /// <summary>Deployment approval policy.</summary>
    public static string Approval(ApprovalPolicy approval) => approval switch
    {
        ApprovalPolicy.None => "Automatic",
        ApprovalPolicy.Manual => "Manual approval",
        _ => throw new ArgumentOutOfRangeException(nameof(approval)),
    };

    /// <summary>HTTP reachability of container hosting.</summary>
    public static string Ingress(IngressExposure ingress) => ingress switch
    {
        IngressExposure.External => "Public (internet)",
        IngressExposure.Internal => "Internal only",
        IngressExposure.None => "No HTTP ingress",
        _ => throw new ArgumentOutOfRangeException(nameof(ingress)),
    };

    /// <summary>Pipeline stage kind.</summary>
    public static string StageKind(PipelineStageKind kind) => kind switch
    {
        PipelineStageKind.Build => "Build",
        PipelineStageKind.Test => "Test",
        PipelineStageKind.Scan => "Scan",
        PipelineStageKind.Deploy => "Deploy",
        PipelineStageKind.Custom => "Custom",
        _ => throw new ArgumentOutOfRangeException(nameof(kind)),
    };

    /// <summary>Pipeline step practice, by the catalog's name; its id when the catalog does not know it.</summary>
    public static string StepAction(string action) =>
        CatalogSet.Embedded.Pipeline.Find(action)?.Label ?? (PipelineAction.IsWellFormed(action) ? action : "Unknown step");

    /// <summary>What starts a pipeline.</summary>
    public static string Trigger(PipelineTriggerKind kind) => kind switch
    {
        PipelineTriggerKind.ChangeProposed => "Change proposed",
        PipelineTriggerKind.BranchUpdated => "Branch updated",
        PipelineTriggerKind.TagCreated => "Tag created",
        PipelineTriggerKind.Schedule => "Schedule",
        PipelineTriggerKind.Manual => "By hand",
        _ => throw new ArgumentOutOfRangeException(nameof(kind)),
    };

    /// <summary>When a stage runs; null when it has no condition of its own.</summary>
    public static string Condition(StageCondition? condition) => condition switch
    {
        null => "After success",
        StageCondition.Failure => "After a failure",
        StageCondition.Always => "Always",
        _ => throw new ArgumentOutOfRangeException(nameof(condition)),
    };

    /// <summary>Build tool, as its project writes the name.</summary>
    public static string Tool(PipelineTool tool) => tool switch
    {
        PipelineTool.Npm => "npm",
        PipelineTool.Pnpm => "pnpm",
        PipelineTool.Pip => "pip",
        PipelineTool.Uv => "uv",
        PipelineTool.Maven => "Maven",
        PipelineTool.Gradle => "Gradle",
        _ => throw new ArgumentOutOfRangeException(nameof(tool)),
    };

    /// <summary>
    /// A step with its language and tool, such as "Run tests (Java, Maven)". Python has nothing to
    /// compile, so its build step is named for what it does.
    /// </summary>
    public static string Step(string action, PipelineTool? tool)
    {
        // A document edited by hand can carry a tool on a step that has none; the tool is ignored there.
        if (tool is not { } used || !PipelineLanguage.NeedsTool(action))
        {
            return StepAction(action);
        }

        (string language, bool compiles) = used switch
        {
            PipelineTool.Npm or PipelineTool.Pnpm => ("Node.js", true),
            PipelineTool.Pip or PipelineTool.Uv => ("Python", false),
            _ => ("Java", true),
        };
        string name = action == PipelineAction.Build && !compiles ? "Install dependencies" : StepAction(action);
        return $"{name} ({language}, {Tool(used)})";
    }
}
