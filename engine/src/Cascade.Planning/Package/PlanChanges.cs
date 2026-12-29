using Cascade.Planning.Comparison;

namespace Cascade.Planning.Package;

/// <summary>
/// What changed since an earlier design, split into what a plan has to cover and what it does not.
/// Shapes and notes that are not part of the plan are not compared.
/// </summary>
public sealed record PlanChanges
{
    private static readonly string[] NotDecisions = ["Pages and notes", "Simulation", "Other settings"];

    /// <summary>When the earlier design was saved, as it records it.</summary>
    public required string Since { get; init; }

    /// <summary>Changes of the design itself, by area. Empty when there is nothing to plan.</summary>
    public required IReadOnlyList<ComparisonArea> ToPlan { get; init; }

    /// <summary>Pages and settings that differ. The plan does not treat them as decisions.</summary>
    public required IReadOnlyList<ComparisonArea> NotDecided { get; init; }

    /// <summary>Differences in how the design is drawn.</summary>
    public required LayoutComparison Layout { get; init; }

    /// <summary>
    /// How many designer notes of the plan could not be compared, because the earlier design holds none.
    /// The architecture.json of a plan leaves them out, so it cannot be told whether they are new.
    /// </summary>
    public required int NotesNotCompared { get; init; }

    /// <summary>How many boxes without a type could not be compared, for the same reason.</summary>
    public required int BoxesNotCompared { get; init; }

    /// <summary>Whether there is something to plan.</summary>
    internal bool HasWork => ToPlan.Count > 0 || NotesNotCompared > 0 || BoxesNotCompared > 0;

    /// <summary>Whether anything differs at all.</summary>
    internal bool HasDifferences => HasWork || NotDecided.Count > 0 || Layout is not { Moved: 0, Restyled: 0, Reordered: 0 };

    /// <summary>
    /// Compares the designs as a plan states them. For a plan of one design, both are already narrowed
    /// to it, and the components it refers to are not changes of their own.
    /// </summary>
    internal static PlanChanges Between(CascadeDocument earlier, CascadeDocument document, DesignArea? design = null)
    {
        DesignComparison comparison = DesignComparer.Compare(PlanDocuments.Canonical(earlier), PlanDocuments.Canonical(document));
        var toPlan = new List<ComparisonArea>();
        var notDecided = new List<ComparisonArea>();
        foreach (ComparisonArea area in comparison.Areas)
        {
            if (design is DesignArea.Cloud or DesignArea.Pipeline && Outside(area))
            {
                continue;
            }

            if (NotDecisions.Contains(area.Title))
            {
                notDecided.Add(area);
                continue;
            }

            Add(toPlan, area, modeling: false);
            Add(notDecided, area, modeling: true);
        }

        bool comparable = earlier.Pages.Any(p => p.Annotations.Count > 0);
        (Page Page, Annotation Note)[] notes = [.. PlanDocuments.DesignerNotes(document)];
        if (comparable && Notes([.. PlanDocuments.DesignerNotes(earlier)], notes) is { Length: > 0 } changed)
        {
            toPlan.Add(new ComparisonArea { Title = "Designer notes", Items = changed });
        }

        Box[] boxes = Boxes(document);
        if (comparable && Compare(Boxes(earlier), boxes) is { Length: > 0 } asked)
        {
            toPlan.Add(new ComparisonArea { Title = "Boxes without a type", Items = asked });
        }

        return new PlanChanges
        {
            Since = earlier.UpdatedAt,
            ToPlan = toPlan,
            NotDecided = notDecided,
            Layout = comparison.Layout,
            NotesNotCompared = comparable ? 0 : notes.Length,
            BoxesNotCompared = comparable ? 0 : boxes.Length,
        };
    }

    // What a cloud or pipeline design only refers to, or takes over from the project.
    private static bool Outside(ComparisonArea area) => area.Title is "Components" or "System and applications" or "Simulation" or "Other settings";

    private static void Add(List<ComparisonArea> areas, ComparisonArea area, bool modeling)
    {
        ComparisonItem[] items = [.. area.Items
            .Select(i => i.Change == ChangeKind.Changed ? i with { Values = [.. i.Values.Where(v => v.Modeling == modeling)] } : i)
            .Where(i => i.Change == ChangeKind.Changed ? i.Values.Count > 0 : !modeling)];
        if (items.Length > 0)
        {
            areas.Add(area with { Items = items });
        }
    }

    // A note has no name of its own, so it goes by its page and its text.
    private static ComparisonItem[] Notes((Page Page, Annotation Note)[] earlier, (Page Page, Annotation Note)[] current)
    {
        static ComparisonItem Item(ChangeKind change, Page page, string? before, string? after) => new()
        {
            Change = change,
            Type = "Note on page",
            Name = page.Name,
            Values = [new ValueChange { Label = "Text", Change = change, Before = before, After = after }],
        };
        static bool Same((Page Page, Annotation Note) a, (Page Page, Annotation Note) b) => a.Page.Id == b.Page.Id && a.Note.Id == b.Note.Id;

        var items = new List<ComparisonItem>();
        foreach ((Page Page, Annotation Note) now in current)
        {
            Annotation? was = earlier.FirstOrDefault(e => Same(e, now)).Note;
            if (was?.Text != now.Note.Text)
            {
                items.Add(Item(was is null ? ChangeKind.Added : ChangeKind.Changed, now.Page, was?.Text, now.Note.Text));
            }
        }

        items.AddRange(earlier.Where(e => !current.Any(c => Same(c, e))).Select(e => Item(ChangeKind.Removed, e.Page, e.Note.Text, null)));
        return [.. items];
    }

    // A box the plan lists as an open question, with everything the question says about it.
    private sealed record Box(string PageId, string Page, string Id, string Text, string To, string From);

    private static Box[] Boxes(CascadeDocument document) =>
        [.. document.Pages.Select(PageContent.ForPlan).SelectMany(page => page.Annotations.Where(PageContent.IsUndecided).Select(box => new Box(
            page.Id,
            page.Name,
            box.Id,
            box.Text,
            Ends(document, page, arrow => arrow.Start, arrow => arrow.End, box.Id),
            Ends(document, page, arrow => arrow.End, arrow => arrow.Start, box.Id))))];

    // The names of what the arrows at one side of a box lead to.
    private static string Ends(CascadeDocument document, Page page, Func<Annotation, ArrowEnd?> near, Func<Annotation, ArrowEnd?> far, string id) =>
        string.Join(", ", page.Annotations
            .Where(a => a.Shape == AnnotationShape.Arrow && near(a) is { Kind: ArrowTargetKind.Shape } end && end.Id == id)
            .Select(a => PageContent.NameOf(document, page, far(a)))
            .OfType<string>()
            .Distinct());

    private static ComparisonItem[] Compare(Box[] earlier, Box[] current)
    {
        static ComparisonItem Item(ChangeKind change, Box box, Box? before, Box? after) => new()
        {
            Change = change,
            Type = "Box on page",
            Name = box.Page,
            Values =
            [
                .. new (string Label, Func<Box, string> Of)[] { ("Text", b => b.Text), ("Arrows to", b => b.To), ("Arrows from", b => b.From) }
                    .Select(v => (v.Label, Before: before is null ? null : v.Of(before), After: after is null ? null : v.Of(after)))
                    .Where(v => v.Before != v.After && (before is not null && after is not null || !string.IsNullOrEmpty(v.Before ?? v.After)))
                    .Select(v => new ValueChange { Label = v.Label, Change = change, Before = v.Before, After = v.After }),
            ],
        };
        static bool Same(Box a, Box b) => a.PageId == b.PageId && a.Id == b.Id;

        // A renamed page is a change of its own, so only what the box says itself is compared.
        return
        [
            .. current.Select(now => (Now: now, Was: earlier.FirstOrDefault(e => Same(e, now))))
                .Where(b => b.Was is null || b.Was with { Page = b.Now.Page } != b.Now)
                .Select(b => Item(b.Was is null ? ChangeKind.Added : ChangeKind.Changed, b.Now, b.Was, b.Now)),
            .. earlier.Where(e => !current.Any(c => Same(c, e))).Select(e => Item(ChangeKind.Removed, e, e, null)),
        ];
    }
}
