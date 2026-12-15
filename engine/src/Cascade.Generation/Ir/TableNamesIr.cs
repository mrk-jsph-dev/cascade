namespace Cascade.Generation.Ir;

/// <summary>
/// Table and column names in the provider's convention: snake_case on PostgreSQL (unquoted
/// identifiers fold to lower case there), PascalCase on SQL Server.
/// </summary>
internal sealed record TableNamesIr
{
    public required string Records { get; init; }
    public required string Outbox { get; init; }
    public required string Inbox { get; init; }
    public required string Id { get; init; }
    public required string Key { get; init; }
    public required string Operation { get; init; }
    public required string Payload { get; init; }
    public required string CreatedAt { get; init; }
    public required string MessageId { get; init; }
    public required string Exchange { get; init; }
    public required string RoutingKey { get; init; }
    public required string MessageType { get; init; }
    public required string DispatchedAt { get; init; }
    public required string Consumer { get; init; }
    public required string ProcessedAt { get; init; }
    public required string MigrationsTable { get; init; }
    public required string EfHistory { get; init; }
    public required string ScriptName { get; init; }
    public required string AppliedAt { get; init; }
}
