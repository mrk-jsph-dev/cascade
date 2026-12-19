namespace Cascade.Model;

/// <summary>A constraint or assumption.</summary>
public sealed record DesignNote
{
    /// <summary>Design item id.</summary>
    public required string Id { get; init; }

    /// <summary>The constraint or assumption.</summary>
    public required string Statement { get; init; }
}
