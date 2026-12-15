namespace Cascade.Validation;

/// <summary>An operation together with the node that owns it and their positions in the document.</summary>
internal sealed record OperationRef(int NodeIndex, Node Node, int OperationIndex, Operation Operation)
{
    public string Path => $"/nodes/{NodeIndex}/spec/operations/{OperationIndex}";

    /// <summary>"Order Service.PlaceOrder".</summary>
    public string DisplayName => $"{Node.Name}.{Operation.Name}";
}
