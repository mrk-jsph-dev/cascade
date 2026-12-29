using System.Globalization;
using Cascade.Planning.Comparison;
using Cascade.Planning.Labels;
using static System.FormattableString;
using M = Cascade.Planning.Package.MarkdownText;

namespace Cascade.Planning.Package;

/// <summary>
/// What a change plan adds to the updated plan: the list of changes since the earlier design, and a
/// prompt that asks for a plan of those changes only.
/// </summary>
internal sealed partial class PlanDocuments
{
    public const string Changes = "CHANGES.md";

    // Designer notes are written with the system's constraints, at the end of the last design document.
    private string NotesDocument => _standalone && _pipelinePages ? Pipeline : MainDocument;

    private string WriteChanges(PlanChanges changes, CascadeDocument earlier)
    {
        var md = new M().Heading(1, $"{M.Text(document.Name)}: what changed")
            .Paragraph($"What differs between the earlier design{SavedAt(changes.Since)} and the design in this plan.")
            .Paragraph(DataRule)
            .Heading(2, "Changes to plan");
        if (changes.ToPlan.Count > 0)
        {
            md.Paragraph("References such as C1 are the ones of this plan. The reference of a removed part is the one it had in the earlier plan.");
            WriteAreas(md, changes.ToPlan);
            if (changes.ToPlan.Any(a => a.Items.Any(i => i.Change == ChangeKind.Added)))
            {
                md.Paragraph($"The details of added parts are in the other documents; start with [{MainDocument}]({MainDocument}).");
            }

            if (!_standalone && changes.ToPlan.Any(a => a.Items.Any(i => i.Change == ChangeKind.Removed)))
            {
                md.Paragraph("Technologies, patterns, requirements and hosting that were recorded only for a removed part went with it. They are not listed one by one.");
            }
        }

        if (changes.NotesNotCompared > 0)
        {
            md.Paragraph($"**Designer notes:** the earlier design holds no notes, or they were left out of the copy that was compared. {Count(changes.NotesNotCompared, "note in this plan", "notes in this plan")} may be new; see [{NotesDocument}]({NotesDocument}).");
        }

        if (changes.BoxesNotCompared > 0)
        {
            md.Paragraph($"**Boxes without a type:** the earlier design holds no drawings, or they were left out of the copy that was compared. {Count(changes.BoxesNotCompared, "box in this plan", "boxes in this plan")} may be new; see [{OpenDecisions}]({OpenDecisions}).");
        }

        List<(string Was, string Now, string Name)> renumbered = Renumbered(earlier);
        if (renumbered.Count > 0)
        {
            md.Heading(2, "Renumbered references")
                .Paragraph("These parts are still in the design, but their number moved. Code, comments or plans written from the earlier plan may use the old one.")
                .Line("| Earlier plan | This plan | Part |").Line("|---|---|---|");
            foreach ((string was, string now, string name) in renumbered)
            {
                md.Line($"| {was} | {now} | {name} |");
            }

            md.Line();
        }

        if (_assessment.Open.Count > 0 || _assessment.Delegated > 0)
        {
            md.Paragraph($"The numbers in [{OpenDecisions}]({OpenDecisions}) (O1, O2, …) are assigned anew in every plan, so they do not match the earlier one.");
        }

        string layout = LayoutText(changes.Layout);
        if (changes.NotDecided.Count > 0 || layout.Length > 0)
        {
            md.Heading(2, "Nothing to build")
                .Paragraph("These differ too, but they are modeling settings or part of the drawing, not decisions of this plan. Do not plan work for them.");
            WriteAreas(md, changes.NotDecided);
            if (layout.Length > 0)
            {
                md.Paragraph($"**Layout only:** {layout}.");
            }
        }

        return md.ToString();
    }

    private static string SavedAt(string time) =>
        DateTimeOffset.TryParse(time, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal, out DateTimeOffset saved)
            ? $", saved on {saved.ToString("yyyy-MM-dd 'at' HH:mm 'UTC'", CultureInfo.InvariantCulture)},"
            : string.Empty;

    private static void WriteAreas(M md, IReadOnlyList<ComparisonArea> areas)
    {
        foreach (ComparisonArea area in areas)
        {
            md.Heading(3, area.Title);
            foreach (ComparisonItem item in area.Items)
            {
                string reference = item.Reference is null ? string.Empty
                    : item.Change == ChangeKind.Removed ? $" ({item.Reference} in the earlier plan)" : $" ({item.Reference})";
                md.Bullet($"**{Word(item.Change)}:** {M.Text(item.Type)} {M.Quoted(item.Name)}{reference}");
                foreach (ValueChange value in item.Values)
                {
                    md.Line($"  - {M.Text(value.Label)}{ValueText(value)}");
                }
            }

            md.Line();
        }
    }

    // An empty text says nothing, so filling or clearing one reads as adding or removing it.
    private static string ValueText(ValueChange value) => value switch
    {
        { Before: "", After: { Length: > 0 } filled } => $": added {M.Quoted(filled)}",
        { Before: { Length: > 0 } cleared, After: "" } => $": removed {M.Quoted(cleared)}",
        { Before: { } before, After: { } after } => $": {M.Quoted(before)} → {M.Quoted(after)}",
        { After: { } after } => $": added {M.Quoted(after)}",
        { Before: { } before } => $": removed {M.Quoted(before)}",
        _ => $": {Word(value.Change).ToLowerInvariant()}",
    };

    private static string Word(ChangeKind change) => change switch
    {
        ChangeKind.Added => "Added",
        ChangeKind.Removed => "Removed",
        ChangeKind.Changed => "Changed",
        _ => throw new ArgumentOutOfRangeException(nameof(change)),
    };

    private static string LayoutText(LayoutComparison layout)
    {
        var parts = new List<string>();
        if (layout.Moved > 0)
        {
            parts.Add(Invariant($"{layout.Moved} moved or resized"));
        }

        if (layout.Restyled > 0)
        {
            parts.Add(Invariant($"{layout.Restyled} with another color or style"));
        }

        if (layout.Reordered > 0)
        {
            parts.Add(Count(layout.Reordered, "list in another order", "lists in another order"));
        }

        return string.Join(", ", parts);
    }

    // References are positions, so removing or reordering parts gives the ones after them another number.
    private List<(string Was, string Now, string Name)> Renumbered(CascadeDocument earlier)
    {
        var moved = new List<(string, string, string)>();
        void Add<T>(string letter, IReadOnlyList<T> old, IReadOnlyList<T> current, Func<T, string> id, Func<T, string> name)
        {
            for (int now = 0; now < current.Count; now++)
            {
                string key = id(current[now]);
                int was = IndexOf(old, o => id(o) == key);
                if (was >= 0 && was != now)
                {
                    moved.Add((Invariant($"{letter}{was + 1}"), Invariant($"{letter}{now + 1}"), name(current[now])));
                }
            }
        }

        Design old = earlier.Design;
        Add("C", earlier.Nodes, document.Nodes, n => n.Id, n => M.Text(n.Name));
        Add("L", earlier.Edges, document.Edges, e => e.Id, e => $"{NodeName(ValidationContext.SourceNodeId(e))} → {NodeName(ValidationContext.TargetNodeId(e))}");
        if (_cloud && CloudDesign.InUse(earlier))
        {
            Add("S", old.Delivery.Services, _design.Delivery.Services, s => s.Id, s => M.Text(CloudDesign.Name(document, s)));
        }

        Add("A", old.Applications, _design.Applications, a => a.Id, a => M.Text(a.Name));
        Add("T", old.Technologies, _design.Technologies, t => t.Id, t => $"{Labels.PlanLabels.Capability(t.Capability)} for {ScopeName(t.Scope)}");
        Add("P", old.Patterns, _design.Patterns, p => p.Id, PatternTitle);
        Add("R", old.QualityRequirements, _design.QualityRequirements, q => q.Id, RequirementTitle);
        Add("D", old.Decisions, _design.Decisions, d => d.Id, d => M.Text(d.Title));
        return moved;
    }

    // Like the full prompt, its only designer text is the system name, quoted.
    private string WriteChangePrompt()
    {
        string name = M.Quoted(document.Name);
        var md = new M().Heading(1, _standalone ? $"Change planning prompt: {DesignName} of {name}" : $"Change planning prompt: {name}");
        if (_assessment.Level != Readiness.ReadinessLevel.PlanningReady)
        {
            md.Paragraph($"> **Status:** {Banner()}");
        }

        string decisions = _assessment.Open.Count > 0 || _assessment.Delegated > 0
            ? $"Go through the items in [{OpenDecisions}]({OpenDecisions}) that the changes touch, by their reference. For items left to you, propose a choice with reasons. For the others, ask the user. Name the remaining items, but do not plan work for them."
            : "The design has no open decisions. If you find something about the changes that it does not settle, ask the user.";
        AppendPromptRules(md
            .Heading(2, "Your task")
            .Paragraph($"The {(_standalone ? $"{DesignName} design" : "design")} of the system {name} changed. Write a plan that brings the existing implementation in line with the changes listed in [{Changes}]({Changes}). You are planning a change, not a new system, and you are not implementing."))
            .Bullet($"Plan only the changes under \"Changes to plan\" in [{Changes}]({Changes}) and what they directly affect. Do not rebuild, restructure, rename or upgrade anything else. If something else seems wrong, report it separately.")
            .Bullet("Never plan to delete or overwrite stored data unless the user has agreed to it.")
            .Line()
            .Heading(2, "Steps")
            .Line($"1. Read [{Changes}]({Changes}). Then read [{Readme}]({Readme}) and the parts of the other documents that the changes refer to. They describe the whole updated design; use them as context, not as a list of work. [{DataFile}]({DataFile}) is the same design as data. {(_standalone ? "Ignore its `implementation` values." : "Ignore its `implementation` values, and any `simulation` and `sim` values.")}")
            .Line("2. Inspect the repository you are working in. For every change, find the code, configuration, tests and data it touches, and report what already exists. If a change is already in place, say so.")
            .Line("3. Check whether the repository matches the earlier design. If the system was not built yet, or differs from it in a way that affects the changes, stop and ask the user how to proceed.")
            .Line("4. Read the business requirements the user supplies separately, if any. This package does not contain them. List every conflict between them, the changes and the repository, and ask the user how to resolve each one.")
            .Line("5. Check that new or replaced technologies work with what the repository already uses, using current official sources. Report anything you could not verify.")
            .Line($"6. {decisions}")
            .Line((_standalone, _cloud) switch
            {
                (false, _) => "7. For everything removed or replaced, state what happens to its code, its data and whatever still calls it.",
                (true, true) => "7. For everything removed or replaced, state what happens to its data and to whatever still uses it.",
                _ => "7. For every stage or step removed or replaced, state what still depends on it, and what no longer runs without it.",
            })
            .Line(_standalone && !_cloud
                ? "8. For each new or changed deployment, state who approves it, what must pass first and how to go back to the last working version. Where the design does not say, ask the user."
                : "8. For each new or changed connection and place data is stored, state how access is controlled and how the data is protected. Where the design does not say, ask the user.")
            .Line("9. Write the plan as described below, then stop and wait for the user's explicit approval before writing code or changing any files.")
            .Line()
            .Heading(2, "What your plan must contain")
            .Paragraph("Write it so that a person who has not seen this package can follow it: short sentences, the names used in the design, and no unexplained abbreviations.")
            .Bullet("**Summary:** what will change, and what stays as it is.")
            .Bullet("**Questions:** what the user must answer first, most important first.")
            .Bullet("**Coverage:** every item under \"Changes to plan\", with the step that covers it, or why it needs no work.")
            .Bullet("**Steps:** small and in order, so that the system keeps working after each one. For each, give the goal, the tasks, the files or parts of the repository it changes, how to check that it is done, and how to undo it.")
            .Bullet((_standalone, _cloud) switch
            {
                (false, _) => "**Data and compatibility:** migrations, and how callers of a changed interface keep working.",
                (true, true) => "**Data and access:** what happens to stored data, and which identities, permissions and secrets change.",
                _ => "**Permissions and secrets:** which ones change, and who changes them.",
            })
            .Bullet("**Verification:** how the changes will be tested, and which existing tests must still pass.")
            .Bullet("**Risks and assumptions:** what could go wrong, and what you assumed.");
        return md.ToString();
    }

    private static void AppendHowToUseChanges(M md) =>
        md.Heading(2, "How to use it")
            .Line($"1. Read [{Changes}]({Changes}) and check that it lists the changes you want.")
            .Line("2. If you keep the earlier plan in your repository, replace its folder with this one. This package holds the whole updated plan.")
            .Line("3. Write down any business requirements that belong to the changes.")
            .Line($"4. Start your coding agent in its planning mode, in the repository that holds the system. Give it [{Prompt}]({Prompt}) and the business requirements.")
            .Line("5. Review the plan it proposes, and approve it before it writes code.")
            .Line()
            .Paragraph($"To keep the plan in the agent's context, copy the section in [{AgentsSnippet}]({AgentsSnippet}) into the instructions file it reads.");
}
