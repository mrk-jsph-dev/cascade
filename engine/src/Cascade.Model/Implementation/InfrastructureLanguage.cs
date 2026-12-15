using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Language of generated infrastructure code.</summary>
public enum InfrastructureLanguage
{
    /// <summary>OpenTofu/Terraform HCL.</summary>
    [JsonStringEnumMemberName("opentofu-hcl")]
    OpenTofuHcl,
}
