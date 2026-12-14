namespace Cascade.Model;

/// <summary>The option chosen for one catalog category.</summary>
public sealed record OptionChoice
{
    /// <summary>Catalog category key.</summary>
    public required string Category { get; init; }

    /// <summary>Catalog option key.</summary>
    public required string Option { get; init; }
}
