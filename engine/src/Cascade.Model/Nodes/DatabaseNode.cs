namespace Cascade.Model;

/// <summary>Relational database.</summary>
public sealed record DatabaseNode : Node
{
    /// <summary>Settings.</summary>
    public required DatabaseSpec Spec { get; init; }

    /// <summary>Parameters of the former simulation, kept from older documents.</summary>
    public DatabaseSim? Sim { get; init; }
}
