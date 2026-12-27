namespace Cascade.Model;

/// <summary>Canvas position of a cloud service.</summary>
public sealed record ServicePosition
{
    /// <summary>Cloud service id.</summary>
    public required string ServiceId { get; init; }

    /// <summary>Horizontal position in canvas units.</summary>
    public required int X { get; init; }

    /// <summary>Vertical position in canvas units.</summary>
    public required int Y { get; init; }
}
