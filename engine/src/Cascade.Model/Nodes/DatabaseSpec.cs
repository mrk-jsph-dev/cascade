namespace Cascade.Model;

/// <summary>Settings of a database.</summary>
public sealed record DatabaseSpec
{
    /// <summary>Database family.</summary>
    public required DatabaseFamily Family { get; init; }

    /// <summary>Connections available to each owning replica; kept from older documents.</summary>
    public int? PoolSize { get; init; }
}
