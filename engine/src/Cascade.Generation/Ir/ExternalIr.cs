namespace Cascade.Generation.Ir;

/// <summary>An external API, answered locally by the stub project.</summary>
internal sealed record ExternalIr
{
    public required string NodeId { get; init; }
    public required string Slug { get; init; }
    public required string Title { get; init; }
    public required string EnvironmentVariable { get; init; }
}
