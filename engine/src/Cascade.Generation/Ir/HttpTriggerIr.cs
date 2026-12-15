namespace Cascade.Generation.Ir;

/// <summary>An HTTP trigger: verb, route template and bodies.</summary>
internal sealed record HttpTriggerIr
{
    /// <summary>Upper-case verb, for example POST.</summary>
    public required string Verb { get; init; }

    /// <summary>PascalCase verb, for example Post (MapPost, [HttpPost]).</summary>
    public required string VerbPascal { get; init; }

    /// <summary>Route template, for example /orders/{orderId}.</summary>
    public required string Path { get; init; }

    /// <summary>Route parameter names in order of appearance.</summary>
    public required IReadOnlyList<string> RouteParameters { get; init; }

    public string? RequestContract { get; init; }

    /// <summary>Route parameter whose value keys sample records; null when the route has none.</summary>
    public string? KeyParameter => RouteParameters.Count > 0 ? RouteParameters[0] : null;
}
