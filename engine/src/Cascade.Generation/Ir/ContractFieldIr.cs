namespace Cascade.Generation.Ir;

/// <summary>A contract field as a C# property.</summary>
internal sealed record ContractFieldIr
{
    /// <summary>PascalCase property name.</summary>
    public required string Property { get; init; }

    /// <summary>camelCase JSON name.</summary>
    public required string JsonName { get; init; }

    /// <summary>Full C# type, for example <c>IReadOnlyList&lt;OrderLine&gt;</c> or <c>string?</c>.</summary>
    public required string Type { get; init; }

    /// <summary>Element type without list or nullability, for example <c>OrderLine</c>.</summary>
    public required string ElementType { get; init; }

    public required bool Required { get; init; }
    public required bool List { get; init; }

    /// <summary>Whether the element is a reference type, which [Required] and NotEmpty() apply to.</summary>
    public required bool IsReferenceType { get; init; }

    public required bool IsIdentity { get; init; }

    /// <summary>C# expression building a sample value; refers to <c>id</c> and <c>now</c>.</summary>
    public required string SampleExpression { get; init; }

    /// <summary>FluentValidation rule chain for required fields, for example <c>NotEmpty()</c>; empty when none.</summary>
    public required string FluentRule { get; init; }
}
