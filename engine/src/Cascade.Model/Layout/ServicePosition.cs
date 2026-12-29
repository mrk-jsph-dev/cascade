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

    /// <summary>Card width, or null for the standard width.</summary>
    public int? Width { get; init; }

    /// <summary>Card height, or null for the standard height.</summary>
    public int? Height { get; init; }

    /// <summary>Drawing order: higher is nearer the front; null is 0.</summary>
    public int? Layer { get; init; }
}
