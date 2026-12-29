using Cascade.Validation.Rules;

namespace Cascade.Validation;

/// <summary>
/// Every rule the validator runs, in the order its issues are reported. Codes of retired rules
/// (E011, E101-E105, W004, W005, W008, W101-W103, P004-P007, P010, P011 and P013) are not reused.
/// </summary>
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
        new LimitsRule(),
        new DuplicateConnectionRule(),
        new ChannelWithoutPublisherRule(),
        new ConsumeWithoutHandlerRule(),
        new ChannelWithoutConsumerRule(),
        new DraftConnectionRule(),
        new UnconnectedComponentRule(),
        new GatewayWithoutRoutesRule(),
        new PipelineCycleRule(),
        new DeployWithoutEnvironmentRule(),
        new ProductionWithoutApprovalRule(),
        new SkippedStageRule(),
        new DeployOnProposedChangeRule(),
        new FailureStageWaitsForNothingRule(),
        new UnknownPracticeRule(),
        new TechnologyFitRule(),
        new HostingFitRule(),
        new ComponentWithoutServiceRule(),
        new UnusedServiceRule(),
        new ProductionCopiesRule(),
        new ServiceStandsAloneRule(),
        new NoMonitoringRule(),
        new CredentialsNotDescribedRule(),
        new StageWithoutStepsRule(),
        new DeployStageDeploysNothingRule(),
        new DeployWithoutTestRule(),
        new ImageNotScannedRule(),
        new ProductionFirstRule(),
        new NoCheckAfterProductionRule(),
        new DualWriteRule(),
        new IdempotentConsumerRule(),
        new DeadLetterRule(),
        new SharedDatabaseRule(),
        new DeepSyncChainRule(),
        new ContractMismatchRule(),
    ];

    /// <summary>Descriptors of every rule, in catalog order.</summary>
    public static IReadOnlyList<RuleDescriptor> All { get; } = [.. Rules.Select(rule => rule.Descriptor)];
}
