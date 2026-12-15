namespace Cascade.Validation;

/// <summary>
/// A document change that resolves an issue. The web app maps <see cref="Command"/> (one of the
/// <see cref="FixCommands"/> names) to an undoable editor command.
/// </summary>
public sealed record IssueFix
{
    /// <summary>Button text, e.g. "Use transactional outbox".</summary>
    public required string Label { get; init; }

    /// <summary>Name of the editor command, from <see cref="FixCommands"/>.</summary>
    public required string Command { get; init; }

    /// <summary>
    /// Command arguments as text. Ordered by key (ordinal), so serialized reports do not depend on
    /// insertion order.
    /// </summary>
    public required IReadOnlyDictionary<string, string> Arguments { get; init; }
}
