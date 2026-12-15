namespace Cascade.Generation.Ir;

/// <summary>A database server container and the database created on it.</summary>
internal sealed record DatabaseIr
{
    public required string NodeId { get; init; }
    public required string Slug { get; init; }
    public required string Title { get; init; }
    public required DatabaseFamily Family { get; init; }

    /// <summary>Database name inside the server, for example orders.</summary>
    public required string DatabaseName { get; init; }

    public required int HostPort { get; init; }
    public required int PoolSize { get; init; }

    public bool IsPostgres => Family == DatabaseFamily.PostgreSql;
}
