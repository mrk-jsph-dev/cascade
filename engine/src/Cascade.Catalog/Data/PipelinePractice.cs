namespace Cascade.Catalog.Data;

/// <summary>A CI/CD practice that a pipeline step can name, with the page it was checked against.</summary>
public sealed record PipelinePractice
{
    /// <summary>The group of the user's own steps, which describe themselves and so have no source.</summary>
    public const string OwnGroup = "own";

    /// <summary>Key recorded as a step's action.</summary>
    public required string Id { get; init; }

    /// <summary>The <see cref="PipelinePracticeGroup"/> it is listed under.</summary>
    public required string Group { get; init; }

    /// <summary>Display name.</summary>
    public required string Label { get; init; }

    /// <summary>The generic icon it is listed with: one of <see cref="Icons"/>.</summary>
    public required string Icon { get; init; }

    /// <summary>The kind of the stage made for it when it is placed on its own, as the design stores it.</summary>
    public required string StageKind { get; init; }

    /// <summary>What a step of it needs besides its action: one of <see cref="Inputs"/>, or null.</summary>
    public string? Takes { get; init; }

    /// <summary>What it is for.</summary>
    public required string Note { get; init; }

    /// <summary>The page (HTTPS) it was checked against; null only for the user's own steps.</summary>
    public string? Source { get; init; }

    /// <summary>Date (YYYY-MM-DD) of that check.</summary>
    public string? VerifiedOn { get; init; }

    /// <summary>Every icon.</summary>
    public static IReadOnlyList<string> Icons { get; } =
    [
        "code", "settings", "hammer", "box", "upload", "tag", "flask", "gauge", "check", "shield", "key", "lock", "list",
        "cloud", "database", "rocket", "split", "person", "activity", "undo", "bell", "terminal", "pencil",
    ];

    /// <summary>
    /// What a step can need: a build tool, the component it is for, a command or a name. A practice
    /// that takes an environment is a setting of the stage's environment and not a step.
    /// </summary>
    public static IReadOnlyList<string> Inputs { get; } = ["tool", "component", "command", "name", "environment"];

    /// <summary>The kinds a stage can have.</summary>
    public static IReadOnlyList<string> StageKinds { get; } = ["build", "test", "scan", "deploy", "custom"];
}
