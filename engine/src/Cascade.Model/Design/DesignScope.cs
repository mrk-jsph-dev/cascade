namespace Cascade.Model;

/// <summary>What a design item applies to.</summary>
public sealed record DesignScope
{
    /// <summary>Kind of element.</summary>
    public required ScopeLevel Level { get; init; }

    /// <summary>Id of the application, component or connection; absent for the system scope.</summary>
    public string? TargetId { get; init; }
}
