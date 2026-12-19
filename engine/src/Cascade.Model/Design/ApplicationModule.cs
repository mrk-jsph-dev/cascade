namespace Cascade.Model;

/// <summary>A module inside an application.</summary>
public sealed record ApplicationModule
{
    /// <summary>Module id, unique within its application.</summary>
    public required string Id { get; init; }

    /// <summary>Display name.</summary>
    public required string Name { get; init; }

    /// <summary>What the module is responsible for.</summary>
    public required string Responsibility { get; init; }
}
