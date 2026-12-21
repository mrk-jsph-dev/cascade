using Cascade.Model.Serialization;
using Cascade.Planning.Package;

namespace Cascade.Planning.Tests;

/// <summary>
/// The gallery's starter template (packages/model/templates/starter.cascade.json): what validation
/// reports for it and what its plan package lists as open, so the gallery's description of it
/// stays true.
/// </summary>
public sealed class StarterTemplateTests
{
    private static CascadeDocument Load() =>
        CascadeDocumentSerializer.Deserialize(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "templates", "starter.cascade.json")));

    [Fact]
    public void The_design_itself_has_no_errors()
    {
        ValidationReport report = ArchitectureValidator.Validate(Load());

        // The style is left for the user to choose and there is no traffic source, so code
        // generation and simulation report what they need; the design itself has no errors.
        Assert.Equal(
            ["CAS-E101 Simulation", "CAS-E207 Generation"],
            report.Issues.Where(i => i.Severity == IssueSeverity.Error).Select(i => $"{i.Code} {i.Scope}").Order(StringComparer.Ordinal));
        Assert.Equal(4, report.Counts.Warnings);
    }

    [Fact]
    public void The_plan_package_lists_the_style_the_hosting_and_the_reliability_requirement_as_open()
    {
        PlanPackage package = PlanPackageBuilder.Build(Load());
        string open = package.Files.Single(f => f.Path == "open-decisions.md").Content;

        Assert.True(package.Readiness.Exportable);
        Assert.Equal(Readiness.ReadinessLevel.Configured, package.Readiness.Design.Level);
        Assert.Contains("## Open (3)", open, StringComparison.Ordinal);
        Assert.Contains("| `style` | Architecture style | Unresolved |", open, StringComparison.Ordinal);
        Assert.Contains("| `technology:tech-api-hosting` | Hosting · API (`n-api`) | Proposed, not confirmed |", open, StringComparison.Ordinal);
        Assert.Contains("| `quality:qr-api-reliability` | Reliability: How reliable the API must be is not decided yet. · API (`n-api`) | Unresolved |", open, StringComparison.Ordinal);
    }
}
