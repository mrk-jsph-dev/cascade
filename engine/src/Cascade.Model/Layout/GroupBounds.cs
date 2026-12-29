namespace Cascade.Model;

/// <summary>Canvas rectangle of a group.</summary>
public sealed record GroupBounds
{
    /// <summary>Group id.</summary>
    public required string GroupId { get; init; }

    /// <summary>Left edge in canvas units.</summary>
    public required int X { get; init; }

    /// <summary>Top edge in canvas units.</summary>
    public required int Y { get; init; }

    /// <summary>Width in canvas units.</summary>
    public required int Width { get; init; }

    /// <summary>Height in canvas units.</summary>
    public required int Height { get; init; }

    /// <summary>True when the page shows the group as one card; null when it shows what is inside.</summary>
    public bool? Collapsed { get; init; }
}
