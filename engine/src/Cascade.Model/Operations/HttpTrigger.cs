namespace Cascade.Model;

/// <summary>An inbound HTTP request.</summary>
public sealed record HttpTrigger : OperationTrigger
{
    /// <summary>HTTP method.</summary>
    public required HttpVerb Method { get; init; }

    /// <summary>Route template, for example /orders/{orderId}.</summary>
    public required string Path { get; init; }

    /// <summary>Contract of the request body, if any.</summary>
    public string? RequestContractId { get; init; }

    /// <summary>Contract of the response body, if any.</summary>
    public string? ResponseContractId { get; init; }
}
