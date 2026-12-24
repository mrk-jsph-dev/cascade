using System.Text.RegularExpressions;
using Cascade.Model.Serialization;
using Cascade.Planning.Package;

namespace Cascade.Planning.Tests;

/// <summary>
/// The four example architectures in the template gallery: each validates without errors and
/// exports a complete, consistent and deterministic plan package that carries the design it
/// records (responsibilities, patterns, quality requirements) instead of placeholders.
/// </summary>
public sealed partial class ExampleDesignTests
{
    private static CascadeDocument Load(string name) =>
        CascadeDocumentSerializer.Deserialize(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "examples", $"{name}.cascade.json")));

    private static string FileText(PlanPackage package, string path) => package.Files.Single(f => f.Path == path).Content;

    [Theory]
    [InlineData("ecommerce")]
    [InlineData("flash-sale")]
    [InlineData("notifications")]
    [InlineData("wallet")]
    public void The_example_validates_and_exports_every_document_its_design_specifies(string name)
    {
        CascadeDocument document = Load(name);
        ValidationReport report = ArchitectureValidator.Validate(document);
        Assert.Empty(report.Issues.Where(i => i.Severity == IssueSeverity.Error).Select(i => $"{i.Code} {i.Scope}: {i.Message}"));

        PlanPackage package = PlanPackageBuilder.Build(document, report);
        Assert.Equal(
            [
                "README.md", "PLAN-PROMPT.md", "technical-design.md", "engineering-patterns.md", "non-functional-requirements.md",
                "verification-criteria.md", "architecture.json", "architecture.svg", "architecture-diagrams.md", "AGENTS-SNIPPET.md",
            ],
            package.Files.Select(f => f.Path).Where(p => p != "open-decisions.md"));
        Assert.Equal(PlanPackageBuilder.CreateArchive(package), PlanPackageBuilder.CreateArchive(PlanPackageBuilder.Build(Load(name))));
    }

    [Theory]
    [InlineData("ecommerce")]
    [InlineData("flash-sale")]
    [InlineData("notifications")]
    [InlineData("wallet")]
    public void The_plan_records_every_responsibility_and_invents_no_quality_target(string name)
    {
        CascadeDocument document = Load(name);
        PlanPackage package = PlanPackageBuilder.Build(document);

        string design = FileText(package, "technical-design.md");
        Assert.DoesNotContain("A dash means the design does not say", design, StringComparison.Ordinal);
        Assert.False(string.IsNullOrWhiteSpace(document.Design.System.Summary));
        Assert.All(document.Nodes, n => Assert.Contains(document.Design.Components, c => c.NodeId == n.Id && c.Responsibilities.Count > 0));

        // The examples confirm no targets, so none may appear as decided.
        Assert.All(document.Design.QualityRequirements, q => Assert.Null(q.Target));
        string requirements = FileText(package, "non-functional-requirements.md");
        Assert.All(document.Design.QualityRequirements, q => Assert.Contains(q.Requirement[..20], requirements, StringComparison.Ordinal));
        Assert.Equal(document.Design.QualityRequirements.Count, Regex.Count(requirements, @"^## R\d+\. ", RegexOptions.Multiline));
        Assert.Equal(document.Design.Patterns.Count, Regex.Count(FileText(package, "engineering-patterns.md"), @"^## P\d+\. ", RegexOptions.Multiline));
    }

    [Theory]
    [InlineData("ecommerce")]
    [InlineData("flash-sale")]
    [InlineData("notifications")]
    [InlineData("wallet")]
    public void Every_link_resolves_and_the_text_diagram_shows_every_component_and_connection(string name)
    {
        CascadeDocument document = Load(name);
        PlanPackage package = PlanPackageBuilder.Build(document);
        var paths = package.Files.Select(f => f.Path).ToHashSet(StringComparer.Ordinal);
        foreach (PlanFile file in package.Files.Where(f => f.Path.EndsWith(".md", StringComparison.Ordinal)))
        {
            int slash = file.Path.LastIndexOf('/');
            string folder = slash < 0 ? string.Empty : file.Path[..(slash + 1)];
            foreach (Match link in MarkdownLink().Matches(file.Content))
            {
                Assert.Contains(folder + link.Groups[1].Value, paths);
            }
        }

        // Each example has one architecture page holding every component.
        string text = FileText(package, "architecture-diagrams.md");
        string chart = text[(text.IndexOf("```mermaid\n", StringComparison.Ordinal) + 11)..text.LastIndexOf("```", StringComparison.Ordinal)];
        string[] lines = chart.Split('\n', StringSplitOptions.RemoveEmptyEntries);
        Assert.All(lines, l => Assert.Matches(ChartLine(), l));
        Assert.Equal(document.Nodes.Count, lines.Count(l => l.StartsWith("  C", StringComparison.Ordinal) && l.Contains('[', StringComparison.Ordinal)));
        // The editor never connects a component to itself, so every connection is drawn.
        Assert.Equal(document.Edges.Count, lines.Count(l => l.Contains("->", StringComparison.Ordinal)));
    }

    [GeneratedRegex(@"(?<!\\)\]\(([^)\s]+)\)")]
    private static partial Regex MarkdownLink();

    [GeneratedRegex(@"^(flowchart LR|  C\d+\[""[^""`<>%]*<br/>[^""`<>%]*""\]|  C\d+ (-->|-\.->)\|""[^""`<>%]*""\| C\d+)$")]
    private static partial Regex ChartLine();
}
