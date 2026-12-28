namespace Cascade.Planning.References;

/// <summary>A component with confirmed hosting that the Terraform files cover.</summary>
internal sealed record TerraformComponent(Node Node, HostingResource Resource, TerraformKind Kind);
