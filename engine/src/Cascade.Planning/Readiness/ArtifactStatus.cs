using System.Text.Json.Serialization;

namespace Cascade.Planning.Readiness;

/// <summary>
/// Readiness of an optional reference artifact (infrastructure or pipeline template). It is reported
/// separately from package readiness: a package can be ready for planning while no artifact is.
/// </summary>
public enum ArtifactStatus
{
    /// <summary>The format or configuration is not qualified, so nothing is emitted.</summary>
    [JsonStringEnumMemberName("unsupported")]
    Unsupported,

    /// <summary>Emitted as a reference template that needs repository and environment adaptation.</summary>
    [JsonStringEnumMemberName("reference-template")]
    ReferenceTemplate,

    /// <summary>Supported, but the design lacks settings the template needs.</summary>
    [JsonStringEnumMemberName("needs-configuration")]
    NeedsConfiguration,

    /// <summary>Passed the syntax, schema, semantic and native checks Cascade can run in the browser.</summary>
    [JsonStringEnumMemberName("validated")]
    Validated,

    /// <summary>Emitted, but only external tooling can validate it.</summary>
    [JsonStringEnumMemberName("needs-external-validation")]
    NeedsExternalValidation,
}
