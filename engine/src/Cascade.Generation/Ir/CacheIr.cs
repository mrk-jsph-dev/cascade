namespace Cascade.Generation.Ir;

/// <summary>A Valkey container serving a cache node.</summary>
internal sealed record CacheIr
{
    public required string NodeId { get; init; }
    public required string Slug { get; init; }
    public required string Title { get; init; }
    public required string ConnectionName { get; init; }
    public required int TtlMs { get; init; }
    public required int HostPort { get; init; }
}
