using System.Reflection;
using System.Text.RegularExpressions;
using Cascade.Generation.Compatibility;
using Cascade.Validation;

namespace Cascade.Generation.Tests;

public sealed partial class CompatibilityRuleCatalogTests
{
    [Fact]
    public void Every_descriptor_field_is_listed_once_in_All()
    {
        RuleDescriptor[] fields = [.. typeof(CompatibilityRuleCatalog)
            .GetFields(BindingFlags.Public | BindingFlags.Static)
            .Where(f => f.FieldType == typeof(RuleDescriptor))
            .Select(f => (RuleDescriptor)f.GetValue(null)!)];

        Assert.Equal(fields.Length, CompatibilityRuleCatalog.All.Count);
        Assert.Equal(fields.OrderBy(r => r.Code, StringComparer.Ordinal), CompatibilityRuleCatalog.All.OrderBy(r => r.Code, StringComparer.Ordinal));
    }

    [Fact]
    public void Codes_are_unique_ordered_and_encode_their_severity()
    {
        IReadOnlyList<RuleDescriptor> all = CompatibilityRuleCatalog.All;

        Assert.Equal(all.Count, all.Select(r => r.Code).Distinct(StringComparer.Ordinal).Count());
        Assert.Equal(all.Select(r => r.Code), all.Select(r => r.Code).OrderBy(c => SeverityOrder(c[4])).ThenBy(c => c, StringComparer.Ordinal));
        foreach (RuleDescriptor rule in all)
        {
            Assert.Matches(CodePattern(), rule.Code);
            IssueSeverity expected = rule.Code[4] switch { 'E' => IssueSeverity.Error, 'W' => IssueSeverity.Warning, _ => IssueSeverity.Info };
            Assert.Equal(expected, rule.Severity);
            Assert.Equal(RuleScope.Generation, rule.Scope);
        }
    }

    [Fact]
    public void Every_descriptor_has_a_title_and_a_sentence_of_rationale()
    {
        foreach (RuleDescriptor rule in CompatibilityRuleCatalog.All)
        {
            Assert.False(string.IsNullOrWhiteSpace(rule.Title), rule.Code);
            Assert.DoesNotContain('.', rule.Title);
            Assert.EndsWith(".", rule.Rationale, StringComparison.Ordinal);
            Assert.True(rule.Rationale.Length >= 40, $"{rule.Code} rationale is too short to explain anything.");
        }
    }

    [Fact]
    public void Compatibility_and_validation_codes_do_not_overlap()
    {
        Assert.Empty(CompatibilityRuleCatalog.All.Select(r => r.Code).Intersect(RuleCatalog.All.Select(r => r.Code), StringComparer.Ordinal));
    }

    [Fact]
    public void The_analyzer_creates_issues_only_from_descriptors()
    {
        // Issues are built by Issue(RuleDescriptor, ...); a code written as a string literal would
        // bypass the catalog and could report a severity the catalog does not document.
        string source = File.ReadAllText(Path.Combine(SourceRoot(), "src", "Cascade.Generation", "Compatibility", "CompatibilityAnalyzer.cs"));

        Assert.DoesNotMatch(CodeLiteralPattern(), source);
    }

    [Fact]
    public void Every_descriptor_is_used_by_the_analyzer()
    {
        // A descriptor nothing reports would document (and list on the rule reference page) a code
        // that can never appear.
        string source = File.ReadAllText(Path.Combine(SourceRoot(), "src", "Cascade.Generation", "Compatibility", "CompatibilityAnalyzer.cs"));
        string[] fields = [.. typeof(CompatibilityRuleCatalog)
            .GetFields(BindingFlags.Public | BindingFlags.Static)
            .Where(f => f.FieldType == typeof(RuleDescriptor))
            .Select(f => f.Name)];

        Assert.NotEmpty(fields);
        foreach (string field in fields)
        {
            Assert.Contains($"CompatibilityRuleCatalog.{field},", source, StringComparison.Ordinal);
        }
    }

    private static int SeverityOrder(char severity) => severity switch { 'E' => 0, 'W' => 1, _ => 2 };

    private static string SourceRoot()
    {
        DirectoryInfo? directory = new(AppContext.BaseDirectory);
        while (directory is not null && !File.Exists(Path.Combine(directory.FullName, "Cascade.slnx")))
        {
            directory = directory.Parent;
        }

        return directory?.FullName ?? throw new InvalidOperationException("engine/Cascade.slnx not found above the test output.");
    }

    [GeneratedRegex("^CAS-[EWI]3[0-9]{2}$")]
    private static partial Regex CodePattern();

    [GeneratedRegex("\"CAS-[EWI]3[0-9]{2}\"")]
    private static partial Regex CodeLiteralPattern();
}
