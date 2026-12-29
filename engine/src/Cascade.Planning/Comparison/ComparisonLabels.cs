using Cascade.Planning.Labels;

namespace Cascade.Planning.Comparison;

/// <summary>
/// What each document property is called in a comparison. A property is looked up as
/// <c>owner.property</c> first, where the owner is the property that holds the object or list it is
/// in, and by its own name after that.
/// </summary>
internal static class ComparisonLabels
{
    /// <summary>Properties that identify a part or record how the document was saved or last viewed.</summary>
    private static readonly HashSet<string> Ignored = new(StringComparer.Ordinal)
    {
        "id", "format", "schemaVersion", "createdAt", "updatedAt", "createdWith", "viewport", "collapsed", "scope",
    };

    private static readonly HashSet<string> Styles = new(StringComparer.Ordinal) { "color", "style" };

    private static readonly HashSet<string> Positions = new(StringComparer.Ordinal) { "x", "y", "width", "height", "points", "start", "end", "layer" };

    // Settings of the former simulation, and settings that only shape the drawing. No plan document states them.
    private static readonly HashSet<string> Modeling = new(StringComparer.Ordinal)
    {
        "sim", "resilience", "replicas", "concurrency", "queueCapacity", "rateLimit", "permitsPerSecond", "burst", "poolSize", "ttlMs",
        "capacity", "overflow", "maxDeliveries", "icon", "linkPageId",
    };

    private static readonly Dictionary<string, string> Labels = new(StringComparer.Ordinal)
    {
        // An empty label adds nothing to the labels of the values inside it.
        ["spec"] = "",
        ["resilience"] = "",
        ["trigger"] = "",
        ["global"] = "",
        ["sim"] = "Simulation",
        ["retry"] = "Retry",
        ["circuitBreaker"] = "Circuit breaker",
        ["rateLimit"] = "Rate limit",
        ["include"] = "Include",
        ["implementation.deployment"] = "Deployment",

        ["name"] = "Name",
        ["slug"] = "Short name",
        ["kind"] = "Kind",
        ["description"] = "Description",
        ["groupId"] = "Group",
        ["linkPageId"] = "Linked page",
        ["label"] = "Kind name",
        ["icon"] = "Icon",

        ["replicas"] = "Replicas",
        ["concurrency"] = "Concurrency",
        ["queueCapacity"] = "Queue capacity",
        ["permitsPerSecond"] = "Requests per second",
        ["burst"] = "Burst",
        ["baseUrlEnvVar"] = "Base URL variable",
        ["family"] = "Family",
        ["poolSize"] = "Connection pool size",
        ["ttlMs"] = "Time to live",
        ["spec.delivery"] = "Delivery guarantee",
        ["ordering"] = "Ordering",
        ["channels"] = "Queue or topic",
        ["channels.type"] = "Type",
        ["capacity"] = "Capacity",
        ["overflow"] = "When full",
        ["maxDeliveries"] = "Maximum deliveries",
        ["deadLetter"] = "Dead-letter queue",
        ["timeoutMs"] = "Timeout",
        ["enabled"] = "Enabled",
        ["maxAttempts"] = "Maximum attempts",
        ["backoff"] = "Backoff",
        ["initialMs"] = "First delay",
        ["maxMs"] = "Longest delay",
        ["jitter"] = "Jitter",
        ["failureRatio"] = "Failure ratio",
        ["minThroughput"] = "Minimum calls",
        ["windowMs"] = "Window",
        ["breakMs"] = "Break duration",

        ["operations"] = "Operation",
        ["operationId"] = "Operation",
        ["trigger.type"] = "Trigger",
        ["trigger.edgeId"] = "Consumes from",
        ["method"] = "Method",
        ["path"] = "Path",
        ["requestContractId"] = "Request contract",
        ["responseContractId"] = "Response contract",
        ["contractId"] = "Message contract",
        ["operations.steps"] = "Steps",

        ["latency"] = "Latency",
        ["processingTime"] = "Processing time",
        ["errorProbability"] = "Error probability",
        ["deliveryLatency"] = "Delivery latency",
        ["readLatency"] = "Read latency",
        ["writeLatency"] = "Write latency",
        ["hitProbability"] = "Hit probability",
        ["networkLatency"] = "Network latency",
        ["dropProbability"] = "Drop probability",

        ["source"] = "From",
        ["target"] = "To",
        ["idempotency"] = "Duplicate handling",
        ["intent"] = "Purpose",
        ["edges.spec.description"] = "Purpose",

        ["version"] = "Version",
        ["fields"] = "Fields",

        ["shape"] = "Shape",
        ["text"] = "Text",
        ["includeInPlan"] = "Include in plan",
        ["annotations"] = "Shape",

        ["seed"] = "Seed",
        ["durationMs"] = "Duration",
        ["traffic"] = "Traffic",
        ["sourceNodeId"] = "Traffic source",
        ["pattern"] = "Pattern",
        ["faults"] = "Fault",
        ["faults.type"] = "Type",
        ["faults.target"] = "Applies to",
        ["faults.nodeId"] = "Applies to",
        ["faults.edgeId"] = "Applies to",
        ["startMs"] = "Starts at",
        ["addedUs"] = "Added latency",
        ["probability"] = "Probability",
        ["factor"] = "Slowdown factor",
        ["activeScenarioId"] = "Selected scenario",

        ["document.style"] = "Architecture style",
        ["styleDecision"] = "Architecture style",
        ["summary"] = "Summary",
        ["responsibilities"] = "Responsibilities",
        ["nodeIds"] = "Components",
        ["organization"] = "Code organization",
        ["organizationDecision"] = "Code organization",
        ["modules"] = "Module",
        ["responsibility"] = "Responsibility",
        ["dependencyRules"] = "Dependency rule",
        ["fromModuleId"] = "From module",
        ["toModuleId"] = "To module",
        ["rule"] = "Rule",
        ["conventions"] = "Conventions",
        ["capability"] = "Technology",
        ["choice"] = "",
        ["decision"] = "",
        ["strength"] = "importance",
        ["rationale"] = "Rationale",
        ["decision.rationale"] = "reason",
        ["purpose"] = "purpose",
        ["verification"] = "verification",
        ["attribute"] = "attribute",
        ["requirement"] = "",
        ["qualityRequirements.target"] = "target",
        ["mechanisms"] = "mechanisms",
        ["implementation"] = "implementation guidance",
        ["title"] = "Title",
        ["statement"] = "Statement",
        ["status"] = "Status",
        ["relatedIds"] = "Linked parts",

        ["delivery.target"] = "Cloud",
        ["targetDecision"] = "Cloud",
        ["platform"] = "Pipeline platform",
        ["platformDecision"] = "Pipeline platform",
        ["customPlatform"] = "Own platform",
        ["triggers"] = "Trigger",
        ["runsOn"] = "Runs for",
        ["runWhen"] = "Runs",
        ["steps.nodeId"] = "Component",
        ["mappingId"] = "",
        ["services.nodeIds"] = "Runs",
        ["customService"] = "Own service",
        ["notes"] = "Notes",
        ["services.environments"] = "In",
        ["connections.from"] = "From",
        ["connections.to"] = "To",
        ["connections.label"] = "Purpose",
        ["scaling"] = "copies",
        ["ingress"] = "HTTP access",
        ["approval"] = "Approval",
        ["dependsOn"] = "Runs after",
        ["environmentId"] = "Environment",
        ["stages.steps"] = "Step",
        ["action"] = "Action",
        ["tool"] = "Tool",
        ["command"] = "Command",

        ["catalogVersion"] = "Catalog version",
        ["ecosystem"] = "Ecosystem",
        ["options"] = "Options",
        ["packageVersions"] = "Package versions",
        ["overrides"] = "Component settings",
        ["tests"] = "Tests",
        ["openTelemetry"] = "OpenTelemetry",
        ["ci"] = "CI",
        ["devContainer"] = "Dev container",
        ["docs"] = "Docs",
        ["sampleSeed"] = "Sample data",
        ["deployment.target"] = "Target",
        ["region"] = "Region",
        ["environment"] = "Environment",
        ["mapping"] = "Services",
        ["iac"] = "Infrastructure language",
        ["pipeline"] = "Pipeline",
    };

    private static readonly Dictionary<string, string> NodeKinds = new(StringComparer.Ordinal)
    {
        ["trafficSource"] = "Traffic source",
        ["gateway"] = "API gateway",
        ["service"] = "Service",
        ["worker"] = "Worker",
        ["broker"] = "Message broker",
        ["database"] = "Database",
        ["cache"] = "Cache",
        ["external"] = "External API",
        ["webApp"] = "Web app",
        ["mobileApp"] = "Mobile app",
        ["function"] = "Function",
        ["identityProvider"] = "Identity provider",
        ["objectStorage"] = "Object storage",
        ["cdn"] = "CDN",
        ["modelProvider"] = "Model provider",
        ["modelGateway"] = "Model gateway",
        ["vectorIndex"] = "Vector index",
        ["agent"] = "AI agent",
        ["toolServer"] = "Tool server",
        ["custom"] = "Custom component",
    };

    private static readonly Dictionary<string, string> EdgeKinds = new(StringComparer.Ordinal)
    {
        ["http"] = "HTTP",
        ["publish"] = "Publish",
        ["consume"] = "Consume",
        ["persistence"] = "SQL",
        ["cache"] = "Cache",
        ["draft"] = PlanLabels.DraftLabel,
        ["uses"] = "Uses",
    };

    public static bool IsIgnored(string property) => Ignored.Contains(property);

    /// <summary>Whether the property, with everything inside it, is a modeling setting and not a decision of the plan.</summary>
    public static bool IsModeling(string property) => Modeling.Contains(property);

    public static bool IsStyle(string owner, string property) =>
        Styles.Contains(property) && owner is "nodes" or "services" or "stages" or "groups" or "annotations";

    public static bool IsPosition(string owner, string property) => owner == "annotations" && Positions.Contains(property);

    /// <summary>The label, empty when the value needs none, or null when the table does not know the property.</summary>
    public static string? Find(string owner, string property) =>
        Labels.GetValueOrDefault($"{owner}.{property}") ?? Labels.GetValueOrDefault(property);

    public static string NodeKind(string? kind) => NodeKinds.GetValueOrDefault(kind ?? string.Empty) ?? Humanize(kind);

    public static string EdgeKind(string? kind) => EdgeKinds.GetValueOrDefault(kind ?? string.Empty) ?? Humanize(kind);

    public static string Capability(string? token) => Named<CapabilityGroup>(token, PlanLabels.Capability);

    public static string Pattern(string? token) => Named<EngineeringPattern>(token, PlanLabels.Pattern);

    public static string Quality(string? token) => Named<QualityDimension>(token, PlanLabels.Quality);

    /// <summary>A stored enum value as the design screens name it.</summary>
    public static string Token(string owner, string property, string token) => (owner, property, token) switch
    {
        ("document", "style", _) => Named<ArchitectureStyle>(token, PlanLabels.Style),
        (_, "organization", _) => Named<ApplicationOrganization>(token, PlanLabels.Organization),
        ("delivery" or "deployment", "target", _) => Named<DeliveryTarget>(token, PlanLabels.Target),
        (_, "platform", _) => Named<PipelinePlatform>(token, PlanLabels.Platform),
        (_, "approval", _) => Named<ApprovalPolicy>(token, PlanLabels.Approval),
        (_, "ingress", _) => Named<IngressExposure>(token, PlanLabels.Ingress),
        (_, "action", _) => PlanLabels.StepAction(token),
        (_, "tool", _) => Named<PipelineTool>(token, PlanLabels.Tool),
        (_, "attribute", _) => Quality(token),
        ("environments", "kind", _) => Named<EnvironmentKind>(token, PlanLabels.Environment),
        ("triggers", "kind", _) or (_, "runsOn", _) => Named<PipelineTriggerKind>(token, PlanLabels.Trigger),
        (_, "runWhen", _) => Named<StageCondition>(token, c => PlanLabels.Condition(c)),
        ("stages", "kind", _) => Named<PipelineStageKind>(token, PlanLabels.StageKind),
        ("nodes", "kind", _) => NodeKind(token),
        ("edges", "kind", _) => EdgeKind(token),
        ("decision", "status", "confirmed") => "Confirmed",
        ("decision", "status", "proposed") => "Proposed, not confirmed",
        ("decision", "status", "unresolved") => "Not decided yet",
        ("decision", "status", "delegated") => "Left to the coding agent",
        ("decision", "source", "user") => "set by the designer",
        ("decision", "source", "inherited") => "carried over from an earlier version",
        ("decision", "source", "default") => "a suggested default",
        ("decision", "source", "recommendation") => "a recommendation",
        (_, "family", "postgresql") => "PostgreSQL",
        (_, "family", "sqlserver") => "SQL Server",
        (_, "family", "redis-compatible") => "Redis-compatible",
        ("trigger", "type", "http") => "HTTP request",
        ("trigger", "type", "message") => "Message",
        ("faults", "type", "errorRate") => "Error rate",
        ("faults", "type", "brokerDelay") => "Broker delay",
        ("faults", "type", "dbSlowdown") => "Database slowdown",
        (_, "idempotency", "inbox") => "Inbox (each message is processed once)",
        (_, "idempotency", "none") => "None",
        (_, "ordering", "per-key") => "Per key",
        (_, "method", _) => token,
        _ => Humanize(token),
    };

    /// <summary>"drop-oldest" as "Drop oldest".</summary>
    public static string Humanize(string? token) =>
        string.IsNullOrEmpty(token) ? string.Empty : char.ToUpperInvariant(token[0]) + token[1..].Replace('-', ' ');

    // Stored names are the enum members' names in kebab case, so they match once the hyphens are gone.
    private static string Named<T>(string? token, Func<T, string> label)
        where T : struct, Enum =>
        Enum.TryParse(token?.Replace("-", string.Empty, StringComparison.Ordinal), ignoreCase: true, out T value) && Enum.IsDefined(value)
            ? label(value)
            : Humanize(token);
}
