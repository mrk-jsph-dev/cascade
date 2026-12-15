namespace Cascade.Model;

/// <summary>A named visual group of components.</summary>
public sealed record Group
{
    /// <summary>Group id.</summary>
    public required string Id { get; init; }

    /// <summary>Display name.</summary>
    public required string Name { get; init; }
}
