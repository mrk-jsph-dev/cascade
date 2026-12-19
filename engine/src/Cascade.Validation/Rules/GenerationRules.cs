using System.Text;
using static System.FormattableString;

namespace Cascade.Validation.Rules;

internal sealed class ReservedIdentifierRule() : ValidationRule(
    "CAS-E201",
    "Name collides with generated code",
    RuleScope.Generation,
    IssueSeverity.Error,
    "Names of operations, contracts and fields become names in the generated code. Some names are already used by .NET or by the generated code itself, and reusing them makes the project fail to build.")
{
    // Compared after conversion to PascalCase, which is how names appear in generated C#. C#
    // keywords are all lower-case and therefore cannot collide once the first letter is upper-case.
    private static readonly HashSet<string> Reserved = new(StringComparer.Ordinal)
    {
        "Action", "Attribute", "Boolean", "Console", "DateTime", "DateTimeOffset", "Decimal", "Environment",
        "Exception", "Func", "Guid", "Host", "HttpClient", "ILogger", "Int32", "Int64", "Math", "Microsoft",
        "Object", "Program", "Results", "String", "System", "Task", "Type", "ValueTask", "WebApplication",
    };

    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        foreach (OperationRef op in context.Operations)
        {
            if (Reserved.Contains(Identifiers.Pascal(op.Operation.Name)))
            {
                report.AddForNode($"Operation name {op.Operation.Name} on {op.Node.Name} collides with a .NET type used by generated code.", op.Node.Id, $"{op.Path}/name");
            }
        }

        IReadOnlyList<Contract> contracts = context.Document.Contracts;
        for (int c = 0; c < contracts.Count; c++)
        {
            Contract contract = contracts[c];
            string typeName = Identifiers.Pascal(contract.Name);
            if (Reserved.Contains(typeName))
            {
                report.AddForNode($"Contract name {contract.Name} collides with a .NET type used by generated code.", null, Invariant($"/contracts/{c}/name"));
            }

            for (int f = 0; f < contract.Fields.Count; f++)
            {
                if (Identifiers.Pascal(contract.Fields[f].Name) == typeName)
                {
                    report.AddForNode($"Field {contract.Fields[f].Name} of {contract.Name} would become a property with the same name as its type.", null, Invariant($"/contracts/{c}/fields/{f}/name"));
                }
            }
        }
    }
}

internal sealed class DuplicateContractNameRule() : ValidationRule(
    "CAS-E202",
    "Duplicate contract name",
    RuleScope.Generation,
    IssueSeverity.Error,
    "Each contract becomes a type and a file; names that differ only in letter case collide on case-insensitive file systems.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        var seen = new Dictionary<string, Contract>(StringComparer.OrdinalIgnoreCase);
        IReadOnlyList<Contract> contracts = context.Document.Contracts;
        for (int c = 0; c < contracts.Count; c++)
        {
            if (!seen.TryAdd(contracts[c].Name, contracts[c]))
            {
                report.AddForNode($"Contract {contracts[c].Name} has the same name as contract {seen[contracts[c].Name].Name}.", null, Invariant($"/contracts/{c}/name"));
            }
        }
    }
}

internal sealed class DuplicateOperationNameRule() : ValidationRule(
    "CAS-E203",
    "Duplicate operation name",
    RuleScope.Generation,
    IssueSeverity.Error,
    "Operations of one component become methods and handler types of one project, so their names must differ (ignoring letter case).")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        foreach (Node node in context.Document.Nodes)
        {
            var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (OperationRef op in context.Operations.Where(o => ReferenceEquals(o.Node, node)))
            {
                if (!seen.Add(op.Operation.Name))
                {
                    report.AddForNode($"{node.Name} has more than one operation named {op.Operation.Name}.", node.Id, $"{op.Path}/name");
                }
            }
        }
    }
}

internal sealed class DuplicateFieldNameRule() : ValidationRule(
    "CAS-E204",
    "Duplicate field name",
    RuleScope.Generation,
    IssueSeverity.Error,
    "Fields become properties in generated code and members in JSON. Two names that differ only in letter case become the same name there.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        IReadOnlyList<Contract> contracts = context.Document.Contracts;
        for (int c = 0; c < contracts.Count; c++)
        {
            var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            for (int f = 0; f < contracts[c].Fields.Count; f++)
            {
                if (!seen.Add(contracts[c].Fields[f].Name))
                {
                    report.AddForNode($"Contract {contracts[c].Name} has more than one field named {contracts[c].Fields[f].Name}.", null, Invariant($"/contracts/{c}/fields/{f}/name"));
                }
            }
        }
    }
}

internal sealed class SlugIdentifierCollisionRule() : ValidationRule(
    "CAS-E205",
    "Project names collide",
    RuleScope.Generation,
    IssueSeverity.Error,
    "Generated project names are built from component slugs with the dashes removed, so slugs such as order-service and orderservice produce the same project name and collide.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        var seen = new Dictionary<string, Node>(StringComparer.OrdinalIgnoreCase);
        for (int n = 0; n < context.Document.Nodes.Count; n++)
        {
            Node node = context.Document.Nodes[n];
            if (node is TrafficSourceNode)
            {
                continue;
            }

            string name = Identifiers.FromSlug(node.Slug);
            if (!seen.TryAdd(name, node) && seen[name].Slug != node.Slug)
            {
                report.AddForNode($"The slugs of {node.Name} and {seen[name].Name} both become the project name {name}.", node.Id, Invariant($"/nodes/{n}/slug"));
            }
        }
    }
}

internal sealed class DuplicateBaseUrlVariableRule() : ValidationRule(
    "CAS-W201",
    "Shared base URL variable",
    RuleScope.Generation,
    IssueSeverity.Warning,
    "Each external dependency reads its base URL from its own environment variable; a shared one points both clients at the same address.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        var seen = new Dictionary<string, Node>(StringComparer.Ordinal);
        for (int n = 0; n < context.Document.Nodes.Count; n++)
        {
            if (context.Document.Nodes[n] is ExternalNode external && !seen.TryAdd(external.Spec.BaseUrlEnvVar, external))
            {
                report.AddForNode($"{external.Name} and {seen[external.Spec.BaseUrlEnvVar].Name} both read {external.Spec.BaseUrlEnvVar}.", external.Id, Invariant($"/nodes/{n}/spec/baseUrlEnvVar"));
            }
        }
    }
}

/// <summary>Conversions from document names to the C# identifiers generated code uses.</summary>
internal static class Identifiers
{
    /// <summary>Upper-cases the first letter: placeOrder → PlaceOrder.</summary>
    public static string Pascal(string name) =>
        name.Length == 0 ? name : string.Concat(char.ToUpperInvariant(name[0]).ToString(), name.AsSpan(1));

    /// <summary>order-service → OrderService.</summary>
    public static string FromSlug(string slug)
    {
        var builder = new StringBuilder(slug.Length);
        foreach (string part in slug.Split('-', StringSplitOptions.RemoveEmptyEntries))
        {
            builder.Append(Pascal(part));
        }

        return builder.ToString();
    }
}

internal sealed class DraftNotGeneratedRule() : ValidationRule(
    "CAS-E206",
    "Draft connection cannot be generated",
    RuleScope.Generation,
    IssueSeverity.Error,
    "Generated code would have to guess what a draft connection means. Choose its kind or remove it before generating.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        for (int e = 0; e < context.Document.Edges.Count; e++)
        {
            if (context.Document.Edges[e] is DraftEdge draft)
            {
                report.AddForEdge($"{context.EdgeLabel(draft)} is a draft. Choose its kind or remove it to generate code.", draft.Id, ValidationContext.EdgePath(e));
            }
        }
    }
}

internal sealed class StyleNotChosenRule() : ValidationRule(
    "CAS-E207",
    "Architecture style not chosen",
    RuleScope.Generation,
    IssueSeverity.Error,
    "The scaffold is laid out for one architecture style. Without a chosen style the generator would have to pick one on the user's behalf.")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        CascadeDocument doc = context.Document;
        if (doc.Style is not null)
        {
            return;
        }

        string message = doc.Design.System.StyleDecision.Status == DecisionStatus.Delegated
            ? "The architecture style is left to the coding agent. Choose a style here to generate code."
            : "No architecture style is chosen. Choose one to generate code.";
        report.AddForNode(message, null, "/style");
    }
}
