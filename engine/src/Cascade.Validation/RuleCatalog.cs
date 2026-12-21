using Cascade.Validation.Rules;

namespace Cascade.Validation;

/// <summary>Every rule the validator runs, in the order its issues are reported.</summary>
public static class RuleCatalog
{
    internal static readonly IReadOnlyList<ValidationRule> Rules =
    [
        new DuplicateIdRule(),
        new DanglingReferenceRule(),
        new InvalidConnectionRule(),
        new DuplicateSlugRule(),
        new SynchronousCycleRule(),
        new StepConnectionRule(),
        new TriggerRule(),
        new ContractKindRule(),
        new DuplicateRouteRule(),
        new CallTargetRule(),
        new TrafficTargetRule(),
        new LimitsRule(),
        new DuplicateConnectionRule(),
        new ChannelWithoutPublisherRule(),
        new ConsumeWithoutHandlerRule(),
        new ChannelWithoutConsumerRule(),
        new NoOperationsRule(),
        new UnusedConnectionRule(),
        new DraftConnectionRule(),
        new UnconnectedComponentRule(),
        new GatewayWithoutRoutesRule(),
        new TrafficSourceTargetRule(),
        new NoTrafficRule(),
        new DistributionRule(),
        new ProbabilityRule(),
        new FaultWindowRule(),
        new FaultTargetKindRule(),
        new FaultPastEndRule(),
        new ZeroTrafficRule(),
        new DraftNotSimulatedRule(),
        new ReservedIdentifierRule(),
        new DuplicateContractNameRule(),
        new DuplicateOperationNameRule(),
        new DuplicateFieldNameRule(),
        new SlugIdentifierCollisionRule(),
        new DuplicateBaseUrlVariableRule(),
        new DraftNotGeneratedRule(),
        new StyleNotChosenRule(),
        new PipelineCycleRule(),
        new DeployWithoutEnvironmentRule(),
        new ProductionWithoutApprovalRule(),
        new DualWriteRule(),
        new IdempotentConsumerRule(),
        new DeadLetterRule(),
        new RetryPolicyRule(),
        new TimeoutBudgetRule(),
        new RetryAmplificationRule(),
        new ExternalBreakerRule(),
        new SharedDatabaseRule(),
        new DeepSyncChainRule(),
        new SinglePointOfFailureRule(),
        new UnboundedQueueRule(),
        new ContractMismatchRule(),
        new CacheTtlRule(),
    ];

    /// <summary>Descriptors of every rule, in catalog order.</summary>
    public static IReadOnlyList<RuleDescriptor> All { get; } = [.. Rules.Select(rule => rule.Descriptor)];
}
