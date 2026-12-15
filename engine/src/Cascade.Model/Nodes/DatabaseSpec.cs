namespace Cascade.Model;

/// <summary>Settings of a database.</summary>
public sealed record DatabaseSpec
{
    /// <summary>Database family.</summary>
    public required DatabaseFamily Family { get; init; }

    /// <summary>Connections available to each owning replica.</summary>
    public required int PoolSize { get; init; }
}
