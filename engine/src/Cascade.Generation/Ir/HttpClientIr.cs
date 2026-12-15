namespace Cascade.Generation.Ir;

/// <summary>A typed HttpClient for one outbound http edge target, with its resilience pipeline.</summary>
internal sealed record HttpClientIr
{
    /// <summary>Client class name, for example FraudScreeningClient.</summary>
    public required string ClassName { get; init; }

    /// <summary>camelCase parameter name.</summary>
    public required string Variable { get; init; }

    /// <summary>Configuration section under which BaseUrl is bound.</summary>
    public required string ConfigSection { get; init; }

    /// <summary>Environment variable that sets the base URL in Compose (Section__BaseUrl, or the external's variable).</summary>
    public required string EnvironmentVariable { get; init; }

    /// <summary>Base URL inside the Compose network.</summary>
    public required string ComposeBaseUrl { get; init; }

    public required bool External { get; init; }
    public required string TargetSlug { get; init; }
    public required string TargetTitle { get; init; }

    /// <summary>Operations of the target service the client calls; empty for externals.</summary>
    public required IReadOnlyList<ClientOperationIr> Operations { get; init; }

    public required ResilienceIr Resilience { get; init; }
}
