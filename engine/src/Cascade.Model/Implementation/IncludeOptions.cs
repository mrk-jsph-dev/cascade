namespace Cascade.Model;

/// <summary>Optional parts of a generated project.</summary>
public sealed record IncludeOptions
{
    /// <summary>Test projects.</summary>
    public required bool Tests { get; init; }

    /// <summary>OpenTelemetry instrumentation.</summary>
    public required bool OpenTelemetry { get; init; }

    /// <summary>CI workflow.</summary>
    public required bool Ci { get; init; }

    /// <summary>Dev container definition.</summary>
    public required bool DevContainer { get; init; }

    /// <summary>Documentation.</summary>
    public required bool Docs { get; init; }

    /// <summary>Sample data seeding.</summary>
    public required bool SampleSeed { get; init; }
}
