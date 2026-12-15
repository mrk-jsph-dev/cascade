namespace Cascade.Catalog.Data;

/// <summary>A container image generated Dockerfiles and Compose files use, pinned to a tag.</summary>
public sealed record ImageEntry
{
    /// <summary>Key templates refer to.</summary>
    public required string Id { get; init; }

    /// <summary>Repository, for example mcr.microsoft.com/dotnet/aspnet.</summary>
    public required string Image { get; init; }

    /// <summary>Pinned tag; never latest.</summary>
    public required string Tag { get; init; }

    /// <summary>SPDX license expression or LicenseRef.</summary>
    public required string License { get; init; }

    /// <summary>Where the image is used.</summary>
    public required string Purpose { get; init; }

    /// <summary>Image reference with tag.</summary>
    public string Reference => $"{Image}:{Tag}";
}
