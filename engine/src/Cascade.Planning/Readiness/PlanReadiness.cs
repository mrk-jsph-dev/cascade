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
    public static ReadinessAssessment Assess(CascadeDocument document, ValidationReport report)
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

        Delivery delivery = design.Delivery;
        if (DeliveryInUse(delivery))
        {
            Visit(delivery.TargetDecision, "delivery:target", null);
            foreach (CloudService service in delivery.Services)
            {
                Visit(service.Decision, $"hosting:{service.Id}", service.NodeIds is [var only] ? new OpenItemTarget { NodeId = only } : new OpenItemTarget { ServiceId = service.Id });
            }

            Visit(delivery.Pipeline.PlatformDecision, "delivery:pipeline", null);
        }

        int contradictions = report.Issues.Count(i => i.Severity == IssueSeverity.Error && i.Scope == RuleScope.Model);
        ReadinessLevel level = contradictions > 0
            ? ReadinessLevel.Contradiction
            : (document.Nodes.Count == 0 && delivery.Services.Count == 0) || drafts > 0
                ? ReadinessLevel.ConceptualDraft
                : open.Count > 0 ? ReadinessLevel.Configured : ReadinessLevel.PlanningReady;
        return new ReadinessAssessment { Level = level, Delegated = delegated, Contradictions = contradictions, Open = open };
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
        ReadinessAssessment design = Assess(document, report);
        bool exportable = design.Level != ReadinessLevel.Contradiction;
        return new PackageReadiness
        {
            Design = design,
            Exportable = exportable,
            BlockedReason = exportable ? null : "The design has blocking errors. Fix them in Design review before generating a plan.",
            Artifacts = new References.ReferenceArtifacts(document).Rows(exportable ? options : PlanOptions.Default, exportable),
        };
    }

    private static OpenItemTarget? TargetOf(DesignScope scope) => scope switch
    {
        { Level: ScopeLevel.Component, TargetId: { Length: > 0 } id } => new OpenItemTarget { NodeId = id },
        { Level: ScopeLevel.Connection, TargetId: { Length: > 0 } id } => new OpenItemTarget { EdgeId = id },
        _ => null,
    };
}
