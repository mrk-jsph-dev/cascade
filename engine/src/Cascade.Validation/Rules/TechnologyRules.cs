using Cascade.Catalog;
using Cascade.Catalog.Resolution;
using static System.FormattableString;

namespace Cascade.Validation.Rules;

internal sealed class TechnologyFitRule() : ValidationRule(
    "CAS-W011",
    "Technology does not fit",
    RuleScope.Model,
    IssueSeverity.Warning,
    "A library or host made for one language cannot be used from another, and a data access library supports only some databases. The coding agent would have to guess which choice you meant.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        foreach (TechnologyMisfit misfit in TechnologyFit.Misfits(context.Document, CatalogSet.Embedded))
        {
            string path = misfit switch
            {
                { TechnologyIndex: { } t } => Invariant($"/design/technologies/{t}/choice"),
                { ResourceIndex: { } r } => Invariant($"/design/delivery/resources/{r}/mappingId"),
                _ => ValidationContext.NodePath(misfit.NodeIndex),
            };
            report.AddForNode(misfit.Message, context.Document.Nodes[misfit.NodeIndex].Id, path);
        }
    }
}
