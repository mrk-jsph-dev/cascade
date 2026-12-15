namespace Cascade.Catalog.Data;

/// <summary>A .NET target framework generated projects can use.</summary>
public sealed record TargetFrameworkEntry
{
    /// <summary>Target framework moniker, for example net10.0.</summary>
    public required string Id { get; init; }

    /// <summary>Display name.</summary>
    public required string Label { get; init; }

    /// <summary>Whether generated projects can target it.</summary>
    public required SupportStatus Status { get; init; }

    /// <summary>SDK version written to global.json.</summary>
    public required string SdkVersion { get; init; }

    /// <summary>global.json rollForward policy.</summary>
    public required string SdkRollForward { get; init; }

    /// <summary>End of Microsoft support, ISO 8601 date.</summary>
    public required string SupportEnds { get; init; }

    /// <summary>Why the framework is or is not used.</summary>
    public required string Note { get; init; }
}
