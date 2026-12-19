namespace Cascade.Model;

/// <summary>Specification of one application's internal structure.</summary>
/// <remarks>Describes responsibilities and dependency rules; it does not create folders or projects.</remarks>
public sealed record ApplicationDesign
{
    /// <summary>Design item id.</summary>
    public required string Id { get; init; }

    /// <summary>Display name.</summary>
    public required string Name { get; init; }

    /// <summary>Components that make up the application.</summary>
    public required IReadOnlyList<string> NodeIds { get; init; }

    /// <summary>Code organization, if chosen.</summary>
    public ApplicationOrganization? Organization { get; init; }

    /// <summary>Provenance of the organization.</summary>
    public required Decision OrganizationDecision { get; init; }

    /// <summary>Modules and their responsibilities.</summary>
    public required IReadOnlyList<ApplicationModule> Modules { get; init; }

    /// <summary>Allowed and forbidden module dependencies.</summary>
    public required IReadOnlyList<DependencyRule> DependencyRules { get; init; }

    /// <summary>Naming, testing organization and cross-cutting conventions.</summary>
    public required IReadOnlyList<string> Conventions { get; init; }
}
