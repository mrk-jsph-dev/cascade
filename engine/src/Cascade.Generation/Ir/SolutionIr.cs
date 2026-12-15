using Cascade.Catalog.Data;

namespace Cascade.Generation.Ir;

/// <summary>
/// Everything templates need to render one solution, derived from a document and its resolved
/// profiles. Identifiers are already sanitized and unique; templates only format them.
/// </summary>
internal sealed record SolutionIr
{
    public required string Name { get; init; }
    public required string Slug { get; init; }
    public required string Title { get; init; }
    public required string Description { get; init; }
    public required string GeneratorVersion { get; init; }
    public required string CatalogVersion { get; init; }
    public required string AdvisorySnapshotDate { get; init; }
    public required TargetFrameworkEntry Framework { get; init; }
    public required IncludeOptions Include { get; init; }
    public required IReadOnlyList<ContractIr> Contracts { get; init; }
    public required IReadOnlyList<ProjectIr> Projects { get; init; }
    public required IReadOnlyList<DatabaseIr> Databases { get; init; }
    public required IReadOnlyList<BrokerIr> Brokers { get; init; }
    public required IReadOnlyList<CacheIr> Caches { get; init; }
    public required IReadOnlyList<ExternalIr> Externals { get; init; }
    public required IReadOnlyList<CentralPackageIr> Packages { get; init; }
    public required IReadOnlyList<ImageEntry> Images { get; init; }
    public required IReadOnlyList<ToolEntry> Tools { get; init; }

    /// <summary>Tested profiles covering every component, with the date CI last verified each (null when never).</summary>
    public required IReadOnlyList<(string Label, string? VerifiedOn)> Verification { get; init; }

    public bool UsesMessaging => Projects.Any(p => p.UsesMessaging);
    public bool UsesEfCore => Projects.Any(p => p.Persistence == "efcore" && p.DataSources.Count > 0);
    public bool UsesPostgres => Databases.Any(d => d.Family == DatabaseFamily.PostgreSql);
    public bool UsesSqlServer => Databases.Any(d => d.Family == DatabaseFamily.SqlServer);
}
