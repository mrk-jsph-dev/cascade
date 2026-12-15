namespace Cascade.Catalog.Practices;

/// <summary>One entry of the Modern Practices Baseline.</summary>
public sealed record Practice
{
    /// <summary>Stable key.</summary>
    public required string Id { get; init; }

    /// <summary>Area, for example Messaging.</summary>
    public required string Area { get; init; }

    /// <summary>Required or forbidden.</summary>
    public required PracticeKind Kind { get; init; }

    /// <summary>The practice in one sentence.</summary>
    public required string Text { get; init; }

    /// <summary>How it is verified.</summary>
    public required PracticeCheck Check { get; init; }
}
