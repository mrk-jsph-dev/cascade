using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>How one deployable application organizes its code.</summary>
public enum ApplicationOrganization
{
    /// <summary>Horizontal layers such as presentation, domain and data access.</summary>
    [JsonStringEnumMemberName("layered")]
    Layered,

    /// <summary>Dependencies point inward toward the domain.</summary>
    [JsonStringEnumMemberName("clean")]
    Clean,

    /// <summary>The core is isolated behind ports and adapters.</summary>
    [JsonStringEnumMemberName("hexagonal")]
    Hexagonal,

    /// <summary>Code is grouped by feature rather than by layer.</summary>
    [JsonStringEnumMemberName("vertical-slice")]
    VerticalSlice,

    /// <summary>Independent modules with explicit public interfaces.</summary>
    [JsonStringEnumMemberName("modular")]
    Modular,
}
