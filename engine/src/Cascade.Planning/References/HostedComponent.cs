namespace Cascade.Planning.References;

/// <summary>A component with confirmed hosting that the reference template covers.</summary>
internal sealed record HostedComponent(Node Node, HostingResource Resource, HostingKind Kind);
