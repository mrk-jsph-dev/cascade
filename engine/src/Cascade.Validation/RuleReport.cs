using System.Globalization;

namespace Cascade.Validation;

/// <summary>Collects the issues of one rule and whether the rule applied to anything.</summary>
internal sealed class RuleReport(RuleDescriptor rule, CascadeDocument document, List<ValidationIssue> sink)
{
    /// <summary>True once the rule found an entity to check; any issue also counts.</summary>
    public bool IsApplicable { get; private set; }

    public int IssueCount { get; private set; }

    /// <summary>Records that the document contains something the rule checks.</summary>
    public void Applies() => IsApplicable = true;

    public void Add(string message, IssueTarget target, IssueFix? fix = null)
    {
        IsApplicable = true;
        IssueCount++;
        sink.Add(new ValidationIssue
        {
            Code = rule.Code,
            Severity = rule.Severity,
            Scope = rule.Scope,
            Area = rule.Area ?? DesignAreas.OfPath(document, target.Path),
            Target = Locate(target),
            Message = message,
            Fix = fix,
        });
    }

    public void AddForNode(string message, string? nodeId, string path, IssueFix? fix = null) =>
        Add(message, new IssueTarget { NodeId = nodeId, Path = path }, fix);

    public void AddForEdge(string message, string edgeId, string path, IssueFix? fix = null) =>
        Add(message, new IssueTarget { EdgeId = edgeId, Path = path }, fix);

    /// <summary>
    /// Names the service, cloud connection or stage that <paramref name="target"/>'s path points into,
    /// so the page can select it. Paths into a page's layout can name one that does not exist, and stay as they are.
    /// </summary>
    private IssueTarget Locate(IssueTarget target)
    {
        Delivery delivery = document.Design.Delivery;
        return target with
        {
            ServiceId = Item(target.Path, "/design/delivery/services/", delivery.Services)?.Id,
            CloudConnectionId = Item(target.Path, "/design/delivery/connections/", delivery.Connections)?.Id,
            StageId = Item(target.Path, "/design/delivery/pipeline/stages/", delivery.Pipeline.Stages)?.Id,
        };
    }

    private static T? Item<T>(string path, string prefix, IReadOnlyList<T> items)
        where T : class
    {
        if (!path.StartsWith(prefix, StringComparison.Ordinal))
        {
            return null;
        }

        string index = path[prefix.Length..].Split('/')[0];
        return int.TryParse(index, NumberStyles.None, CultureInfo.InvariantCulture, out int i) && i < items.Count ? items[i] : null;
    }

    public static IssueFix Fix(string label, string command, params (string Name, string Value)[] arguments)
    {
        var sorted = new SortedDictionary<string, string>(StringComparer.Ordinal);
        foreach ((string name, string value) in arguments)
        {
            sorted.Add(name, value);
        }

        return new IssueFix { Label = label, Command = command, Arguments = sorted };
    }
}
