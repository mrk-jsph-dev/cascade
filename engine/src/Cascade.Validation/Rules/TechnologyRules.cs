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
        Report(TechnologyFit.Misfits(context.Document, CatalogSet.Embedded), context, report);
    }

    internal static void Report(IReadOnlyList<TechnologyMisfit> misfits, ValidationContext context, RuleReport report)
    {
        foreach (TechnologyMisfit misfit in misfits)
        {
            string path = misfit switch
            {
                { TechnologyIndex: { } t } => Invariant($"/design/technologies/{t}/choice"),
                { ServiceIndex: { } s } => Invariant($"/design/delivery/services/{s}/mappingId"),
                _ => ValidationContext.NodePath(misfit.NodeIndex),
            };
            report.AddForNode(misfit.Message, context.Document.Nodes[misfit.NodeIndex].Id, path);
        }
    }
}

internal sealed class HostingFitRule() : ValidationRule(
    "CAS-W012",
    "Hosting does not match the deployment target",
    RuleScope.Model,
    IssueSeverity.Warning,
    "A service of one cloud does not run on another, and a messaging client works only with the brokers it was made for. The coding agent would have to guess which choice you meant.",
    DesignArea.Cloud)
{
    public override void Evaluate(ValidationContext context, RuleReport report) =>
        TechnologyFitRule.Report(HostingFit.Misfits(context.Document, CatalogSet.Embedded), context, report);
}
