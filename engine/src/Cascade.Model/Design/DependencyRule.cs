namespace Cascade.Model;

/// <summary>A rule about whether one module may depend on another.</summary>
public sealed record DependencyRule
{
    /// <summary>Rule id, unique within its application.</summary>
    public required string Id { get; init; }

    /// <summary>The depending module.</summary>
    public required string FromModuleId { get; init; }

    /// <summary>The module depended on.</summary>
    public required string ToModuleId { get; init; }

    /// <summary>Whether the dependency is allowed.</summary>
    public required DependencyRuleKind Rule { get; init; }
}
