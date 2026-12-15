namespace Cascade.Generation.Ir;

/// <summary>An operation as a handler class with its trigger and ordered steps.</summary>
internal sealed record OperationIr
{
    public required string Id { get; init; }

    /// <summary>PascalCase operation name, for example PlaceOrder.</summary>
    public required string Name { get; init; }

    /// <summary>Kebab-case name, used for routes of external calls and log scopes.</summary>
    public required string Kebab { get; init; }

    public HttpTriggerIr? Http { get; init; }
    public MessageTriggerIr? Message { get; init; }
    public required IReadOnlyList<StepIr> Steps { get; init; }

    /// <summary>Response contract name, or null when the operation returns no body.</summary>
    public string? ResponseContract { get; init; }

    /// <summary>Whether a read step can find nothing, which makes the operation return NotFound.</summary>
    public required bool CanBeNotFound { get; init; }

    /// <summary>Data sources the operation writes, in first-use order.</summary>
    public required IReadOnlyList<string> WrittenSources { get; init; }

    /// <summary>Data sources the operation touches at all, in first-use order; each becomes a constructor dependency.</summary>
    public required IReadOnlyList<string> UsedSources { get; init; }

    public required IReadOnlyList<string> UsedClients { get; init; }
    public required bool UsesPublisher { get; init; }
    public required bool UsesCache { get; init; }
}
