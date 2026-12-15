namespace Cascade.Model;

/// <summary>Versions of the software that created a document.</summary>
public sealed record CreatedWith
{
    /// <summary>Cascade app version.</summary>
    public required string App { get; init; }

    /// <summary>Engine version.</summary>
    public required string Engine { get; init; }
}
