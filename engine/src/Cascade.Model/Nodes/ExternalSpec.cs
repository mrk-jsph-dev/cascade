namespace Cascade.Model;

/// <summary>Settings of an external API.</summary>
public sealed record ExternalSpec
{
    /// <summary>Environment variable holding the API's base URL in generated code.</summary>
    public required string BaseUrlEnvVar { get; init; }
}
