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
        _ => throw new ArgumentOutOfRangeException(nameof(node)),
    };

    /// <summary>Connection kind.</summary>
    public static string EdgeKind(Edge edge) => edge switch
    {
        HttpEdge => "HTTP",
        PublishEdge => "Publish",
        ConsumeEdge => "Consume",
        PersistenceEdge => "SQL",
        CacheEdge => "Cache",
        DraftEdge => "Draft",
        _ => throw new ArgumentOutOfRangeException(nameof(edge)),
    };
}
