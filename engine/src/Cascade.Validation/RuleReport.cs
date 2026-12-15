namespace Cascade.Validation;

/// <summary>Collects the issues of one rule and whether the rule applied to anything.</summary>
internal sealed class RuleReport(RuleDescriptor rule, List<ValidationIssue> sink)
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
            Target = target,
            Message = message,
            Fix = fix,
        });
    }

    public void AddForNode(string message, string? nodeId, string path, IssueFix? fix = null) =>
        Add(message, new IssueTarget { NodeId = nodeId, Path = path }, fix);

    public void AddForEdge(string message, string edgeId, string path, IssueFix? fix = null) =>
        Add(message, new IssueTarget { EdgeId = edgeId, Path = path }, fix);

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
