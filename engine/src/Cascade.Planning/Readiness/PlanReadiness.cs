using Cascade.Planning.Labels;
using Cascade.Planning.Package;

namespace Cascade.Planning.Readiness;

/// <summary>
/// Assesses design readiness. The web app's live view computes the same result in
/// <c>studio/readiness.ts</c>; both are checked against the shared fixtures in
/// <c>packages/model/fixtures/readiness</c>, so the order and keys here must not drift from it.
/// </summary>
public static class PlanReadiness
{
    /// <summary>Assesses <paramref name="document"/> using the validator's <paramref name="report"/> for the same document.</summary>
    public static ReadinessAssessment Assess(CascadeDocument document, ValidationReport report) => Assess(document, report, null);

    /// <summary>
    /// Assesses one design of <paramref name="document"/>, or the whole project when <paramref name="area"/> is null.
    /// Decisions and errors of the other designs do not count.
    /// </summary>
    public static ReadinessAssessment Assess(CascadeDocument document, ValidationReport report, DesignArea? area)
    {
        ArgumentNullException.ThrowIfNull(document);
        ArgumentNullException.ThrowIfNull(report);

        var open = new List<OpenItem>();
        int delegated = 0;
        void Visit(Decision decision, string key, OpenItemTarget? target)
        {
            if (decision.Status == DecisionStatus.Delegated)
            {
                delegated++;
            }

            OpenItemState? state = decision.Status switch
            {
                DecisionStatus.Unresolved => OpenItemState.Unresolved,
                DecisionStatus.Proposed => OpenItemState.Unconfirmed,
                _ => null,
            };
            if (state is { } s)
            {
                open.Add(new OpenItem { Key = key, State = s, Target = target });
            }
        }

        Design design = document.Design;
        Delivery delivery = design.Delivery;
        IReadOnlyList<DesignArea> areas = area is { } one ? [one] : DesignAreas.Of(document);
        int drafts = areas.Contains(DesignArea.Architecture) ? VisitArchitecture() : 0;
        bool whole = area is null && DeliveryInUse(delivery);
        if (whole || area == DesignArea.Cloud)
        {
            // A pipeline on its own has no cloud to decide on.
            if (areas.Contains(DesignArea.Cloud) || areas.Contains(DesignArea.Architecture))
            {
                Visit(delivery.TargetDecision, "delivery:target", null);
            }

            foreach (CloudService service in delivery.Services)
            {
                Visit(service.Decision, $"hosting:{service.Id}", area is null && service.NodeIds is [var only] ? new OpenItemTarget { NodeId = only } : new OpenItemTarget { ServiceId = service.Id });
            }
        }

        // Likewise, a cloud on its own has no pipeline to decide on.
        if ((whole && (areas.Contains(DesignArea.Pipeline) || areas.Contains(DesignArea.Architecture))) || area == DesignArea.Pipeline)
        {
            Visit(delivery.Pipeline.PlatformDecision, "delivery:pipeline", null);
        }

        // Boxes the user drew and chose to list without a type belong to no design. They count with
        // the pages the plan is made from.
        PageParts parts = area switch
        {
            DesignArea.Architecture => PageParts.Components,
            DesignArea.Cloud => PageParts.Services,
            DesignArea.Pipeline => PageParts.Stages,
            _ => PageParts.None,
        };
        foreach (Page page in document.Pages.Where(p => area is null || PageContent.Of(p) is var holds && (holds == PageParts.None || holds.HasFlag(parts))))
        {
            foreach (Annotation shape in page.Annotations.Where(PageContent.IsUndecided))
            {
                open.Add(new OpenItem { Key = $"shape:{page.Id}:{shape.Id}", State = OpenItemState.Unresolved, Target = new OpenItemTarget { AnnotationId = shape.Id } });
            }
        }

        int contradictions = report.Issues.Count(i => i.Severity == IssueSeverity.Error && i.Scope == RuleScope.Model && (area is null || i.Area == area));
        bool started = area switch
        {
            DesignArea.Architecture => document.Nodes.Count > 0,
            DesignArea.Cloud => delivery.Services.Count > 0,
            DesignArea.Pipeline => delivery.Pipeline.Stages.Count > 0,
            _ => document.Nodes.Count > 0 || delivery.Services.Count > 0 || delivery.Pipeline.Stages.Count > 0,
        };
        ReadinessLevel level = contradictions > 0
            ? ReadinessLevel.Contradiction
            : !started || drafts > 0
                ? ReadinessLevel.ConceptualDraft
                : open.Count > 0 ? ReadinessLevel.Configured : ReadinessLevel.PlanningReady;
        return new ReadinessAssessment { Level = level, Delegated = delegated, Contradictions = contradictions, Open = open };

        int VisitArchitecture()
        {
            Visit(design.System.StyleDecision, "style", null);
            int drafts = 0;
            foreach (Edge edge in document.Edges)
            {
                if (edge is DraftEdge)
                {
                    drafts++;
                    open.Add(new OpenItem { Key = $"edge:{edge.Id}", State = OpenItemState.Draft, Target = new OpenItemTarget { EdgeId = edge.Id } });
                }
            }

            foreach (ApplicationDesign app in design.Applications)
            {
                OpenItemTarget? target = app.NodeIds.Count == 1 ? new OpenItemTarget { NodeId = app.NodeIds[0] } : null;
                Visit(app.OrganizationDecision, $"app:{app.Id}", target);
            }

            foreach (TechnologySelection item in design.Technologies)
            {
                Visit(item.Decision, $"technology:{item.Id}", TargetOf(item.Scope));
            }

            foreach (PatternSelection item in design.Patterns)
            {
                Visit(item.Decision, $"pattern:{item.Id}", TargetOf(item.Scope));
            }

            foreach (QualityRequirement item in design.QualityRequirements)
            {
                Visit(item.Decision, $"quality:{item.Id}", TargetOf(item.Scope));
            }

            return drafts;
        }
    }

    /// <summary>
    /// Whether the user has started a delivery design. Until then its decisions are not open items,
    /// so a design without deployment or pipeline intent keeps the readiness it had before.
    /// </summary>
    public static bool DeliveryInUse(Delivery delivery)
    {
        ArgumentNullException.ThrowIfNull(delivery);
        return delivery.Environments.Count > 0 || delivery.Services.Count > 0 || delivery.Pipeline.Stages.Count > 0
            || delivery.TargetDecision.Status != DecisionStatus.Unresolved || delivery.Pipeline.PlatformDecision.Status != DecisionStatus.Unresolved;
    }

    /// <summary>Package readiness for <paramref name="document"/>; see <see cref="PackageReadiness"/>.</summary>
    public static PackageReadiness Package(CascadeDocument document, ValidationReport report) =>
        Package(document, report, PlanOptions.Default);

    /// <summary>Package readiness for <paramref name="document"/> when exported with <paramref name="options"/>.</summary>
    public static PackageReadiness Package(CascadeDocument document, ValidationReport report, PlanOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);
        DesignArea? area = PlanScope.Resolve(document, options.Design);
        ReadinessAssessment design = Assess(document, report, area);
        bool held = area is not { } one || DesignAreas.Of(document).Contains(one);
        bool exportable = held && design.Level != ReadinessLevel.Contradiction;
        string? name = area is { } planned ? PlanLabels.Area(planned) : null;
        return new PackageReadiness
        {
            Design = design,
            Exportable = exportable,
            BlockedReason = exportable ? null
                : !held ? $"This project has no {name!.ToLowerInvariant()} design."
                : name is null ? "The design has blocking errors. Fix them in the review before generating a plan."
                : $"The {name.ToLowerInvariant()} design has blocking errors. Fix them in the review before generating a plan.",
            Artifacts = new References.ReferenceArtifacts(document).Rows(exportable ? options : PlanOptions.Default, area, exportable),
        };
    }

    private static OpenItemTarget? TargetOf(DesignScope scope) => scope switch
    {
        { Level: ScopeLevel.Component, TargetId: { Length: > 0 } id } => new OpenItemTarget { NodeId = id },
        { Level: ScopeLevel.Connection, TargetId: { Length: > 0 } id } => new OpenItemTarget { EdgeId = id },
        _ => null,
    };
}
