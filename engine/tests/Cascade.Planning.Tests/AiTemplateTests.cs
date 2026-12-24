using Cascade.Model.Serialization;
using Cascade.Planning.Package;

namespace Cascade.Planning.Tests;

/// <summary>
/// The gallery's AI templates (packages/model/templates): what validation reports for them and what
/// their plan packages list as open, so the gallery's description of them stays true.
/// </summary>
public sealed class AiTemplateTests
{
    private static CascadeDocument Load(string name) =>
        CascadeDocumentSerializer.Deserialize(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "templates", name + ".cascade.json")));

    [Theory]
    [InlineData("support-assistant")]
    [InlineData("document-extraction")]
    public void The_design_itself_has_no_issues(string name)
    {
        ValidationReport report = ArchitectureValidator.Validate(Load(name));

        // Nothing in it is simulated, so only simulation reports what it would need.
        Assert.DoesNotContain(report.Issues, i => i.Scope != RuleScope.Simulation);
    }

    [Theory]
    [InlineData("support-assistant", 3, 2, "decisions/0001-use-an-agent-instead-of-a-fixed-pipeline.md")]
    [InlineData("document-extraction", 1, 2, "decisions/0001-use-fixed-steps-instead-of-an-agent.md")]
    public void The_plan_package_lists_every_choice_as_open(string name, int patterns, int requirements, string record)
    {
        PlanPackage package = PlanPackageBuilder.Build(Load(name));
        string Content(string path) => package.Files.Single(f => f.Path == path).Content;
        string[] open = Content("open-decisions.md").Split('\n');

        Assert.True(package.Readiness.Exportable);
        Assert.Contains("| O1 | Which architecture style should the system use? | Not decided yet |", open);
        for (int i = 1; i <= patterns; i++)
        {
            Assert.Single(open, l => l.EndsWith($"? (P{i}) | Proposed, not confirmed |", StringComparison.Ordinal));
        }

        for (int i = 1; i <= requirements; i++)
        {
            Assert.Single(open, l => l.EndsWith($" (R{i}) | Not decided yet |", StringComparison.Ordinal));
        }

        Assert.Equal(1 + patterns + requirements, package.Readiness.Design.Open.Count);
        // The same file leads to what is unsettled without being counted above.
        string rest = Content("open-decisions.md")[Content("open-decisions.md").IndexOf("## Also to confirm", StringComparison.Ordinal)..];
        Assert.Contains("- D1, ", rest, StringComparison.Ordinal);
        Assert.Contains("The design does not specify technology choices or project structure.", rest, StringComparison.Ordinal);
        Assert.Contains("The AI components bring their own questions.", rest, StringComparison.Ordinal);
        Assert.Contains("- Status: Proposed", Content(record), StringComparison.Ordinal);
        Assert.Matches("\n- Applies to: [A-Z][A-Za-z ,]+\n", Content(record));
        Assert.Contains("## AI components", Content("technical-design.md"), StringComparison.Ordinal);
    }
}
