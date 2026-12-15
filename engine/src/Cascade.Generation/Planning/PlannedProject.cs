namespace Cascade.Generation.Planning;

/// <summary>A project of the generated solution and the packages it references directly.</summary>
public sealed record PlannedProject
{
    /// <summary>Project name, for example OrderService or EcommercePlatform.Messaging.</summary>
    public required string Name { get; init; }

    /// <summary>Node the project implements; null for shared libraries and test projects.</summary>
    public string? NodeId { get; init; }

    /// <summary>Package ids, ordered.</summary>
    public required IReadOnlyList<string> Packages { get; init; }
}
