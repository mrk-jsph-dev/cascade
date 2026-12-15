namespace Cascade.Generation.Ir;

/// <summary>A generated project: the gateway, a service or a worker.</summary>
internal sealed record ProjectIr
{
    public required string NodeId { get; init; }

    /// <summary>gateway, service or worker.</summary>
    public required string Kind { get; init; }

    /// <summary>Kebab-case node slug; Compose service and image name.</summary>
    public required string Slug { get; init; }

    /// <summary>PascalCase project, assembly and root namespace name.</summary>
    public required string Name { get; init; }

    public required string Title { get; init; }
    public required int Replicas { get; init; }

    /// <summary>Host port published on 127.0.0.1 by the Compose file.</summary>
    public required int HostPort { get; init; }

    public required string Api { get; init; }
    public required string Persistence { get; init; }
    public required string Validation { get; init; }
    public required string Logging { get; init; }

    public required IReadOnlyList<OperationIr> Operations { get; init; }
    public required IReadOnlyList<HttpClientIr> Clients { get; init; }
    public required IReadOnlyList<PublishTargetIr> Publishers { get; init; }
    public required IReadOnlyList<DataSourceIr> DataSources { get; init; }
    public required IReadOnlyList<CacheUseIr> Caches { get; init; }
    public required IReadOnlyList<GatewayRouteIr> Routes { get; init; }
    public required IReadOnlyList<GatewayClusterIr> Clusters { get; init; }
    public GatewayRateLimitIr? RateLimit { get; init; }

    /// <summary>Key under ConnectionStrings of the broker the project publishes to and consumes from; null without messaging.</summary>
    public string? BrokerConnection { get; init; }

    /// <summary>Package ids the project references, ordered; versions come from the central file.</summary>
    public required IReadOnlyList<string> PackageReferences { get; init; }

    /// <summary>Contracts validated by the project's endpoints (request bodies).</summary>
    public required IReadOnlyList<ContractIr> ValidatedContracts { get; init; }

    public IEnumerable<OperationIr> HttpOperations => Operations.Where(o => o.Http is not null);
    public IEnumerable<OperationIr> MessageOperations => Operations.Where(o => o.Message is not null);
    public bool UsesMessaging => Publishers.Count > 0 || MessageOperations.Any();
    public bool HasInbox => DataSources.Any(d => d.HasInbox);
    public bool HasOutbox => DataSources.Any(d => d.HasOutbox);

    /// <summary>
    /// Whether the project needs ICU: Microsoft.Data.SqlClient throws "Globalization Invariant Mode
    /// is not supported", so components connecting to SQL Server run with culture data.
    /// </summary>
    public bool NeedsIcu => DataSources.Any(d => !d.Database.IsPostgres);
}
