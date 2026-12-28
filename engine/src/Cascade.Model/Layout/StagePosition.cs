namespace Cascade.Model;

/// <summary>Canvas position of a pipeline stage.</summary>
public sealed record StagePosition
{
    /// <summary>Pipeline stage id.</summary>
    public required string StageId { get; init; }

    /// <summary>Horizontal position in canvas units.</summary>
    public required int X { get; init; }

    /// <summary>Vertical position in canvas units.</summary>
    public required int Y { get; init; }
}
