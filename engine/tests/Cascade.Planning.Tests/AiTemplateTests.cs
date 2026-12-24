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
    [InlineData("support-assistant", "p-retrieval p-approval p-least", "q-answers q-customer", "decisions/0001-use-an-agent-instead-of-a-fixed-pipeline.md")]
    [InlineData("document-extraction", "p-check", "q-reading q-access", "decisions/0001-use-fixed-steps-instead-of-an-agent.md")]
    public void The_plan_package_lists_every_choice_as_open(string name, string patterns, string requirements, string record)
    {
        PlanPackage package = PlanPackageBuilder.Build(Load(name));
        string Content(string path) => package.Files.Single(f => f.Path == path).Content;
        string[] open = Content("open-decisions.md").Split('\n');

        Assert.True(package.Readiness.Exportable);
        Assert.Contains("| `style` | Architecture style | Unresolved |", open);
        foreach (string pattern in patterns.Split(' '))
        {
            Assert.Contains(open, l => l.StartsWith($"| `pattern:{pattern}` |", StringComparison.Ordinal) && l.EndsWith("| Proposed, not confirmed |", StringComparison.Ordinal));
        }

        foreach (string requirement in requirements.Split(' '))
        {
            Assert.Contains(open, l => l.StartsWith($"| `quality:{requirement}` |", StringComparison.Ordinal) && l.EndsWith("| Unresolved |", StringComparison.Ordinal));
        }

        Assert.Contains("- Status: Proposed", Content(record), StringComparison.Ordinal);
        Assert.Contains("## AI components", Content("technical-design.md"), StringComparison.Ordinal);
    }
}
