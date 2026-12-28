namespace Cascade.Planning.Package;

/// <summary>What an export adds beyond the plan documents. Reference artifacts are opt-in.</summary>
public sealed record PlanOptions
{
    /// <summary>No reference artifacts: the plan documents only.</summary>
    public static PlanOptions Default { get; } = new();

    /// <summary>The design to plan, or null for the whole project.</summary>
    public DesignArea? Design { get; init; }

    /// <summary>Include the infrastructure reference template when it is available for the design.</summary>
    public bool IncludeInfrastructure { get; init; }

    /// <summary>Include the pipeline reference workflow when it is available for the design.</summary>
    public bool IncludePipeline { get; init; }

    /// <summary>Include the Terraform reference files when they are available for the design.</summary>
    public bool IncludeTerraform { get; init; }
}
