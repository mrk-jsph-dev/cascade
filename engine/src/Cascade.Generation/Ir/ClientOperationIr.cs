namespace Cascade.Generation.Ir;

/// <summary>A target-service operation a typed client calls.</summary>
internal sealed record ClientOperationIr
{
    public required string Name { get; init; }
    public required string Verb { get; init; }
    public required string VerbPascal { get; init; }

    /// <summary>Route template of the called operation.</summary>
    public required string Path { get; init; }

    /// <summary>C# interpolated-string body of the relative URI, route values escaped, for example <c>accounts/{Uri.EscapeDataString(id)}/balance</c>.</summary>
    public required string UriExpression { get; init; }

    public required bool HasRouteParameters { get; init; }
    public string? RequestContract { get; init; }
    public string? ResponseContract { get; init; }
}
