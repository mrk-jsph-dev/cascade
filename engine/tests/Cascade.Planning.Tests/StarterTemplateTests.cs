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

        // There is no traffic source, so simulation reports what it needs; the design itself has no
        // errors. The open style is a plan decision, not a validation issue.
        Assert.Equal(
            ["CAS-E101 Simulation"],
            report.Issues.Where(i => i.Severity == IssueSeverity.Error).Select(i => $"{i.Code} {i.Scope}").Order(StringComparer.Ordinal));
        Assert.Equal(2, report.Counts.Warnings);
    }

    [Fact]
    public void The_plan_package_lists_the_style_the_hosting_and_the_reliability_requirement_as_open()
    {
        PlanPackage package = PlanPackageBuilder.Build(Load());
        string open = package.Files.Single(f => f.Path == "open-decisions.md").Content;

        Assert.True(package.Readiness.Exportable);
        Assert.Equal(Readiness.ReadinessLevel.Configured, package.Readiness.Design.Level);
        Assert.Equal(3, package.Readiness.Design.Open.Count);
        Assert.Contains("## To settle", open, StringComparison.Ordinal);
        Assert.Contains("| O1 | Which architecture style should the system use? | Not decided yet |", open, StringComparison.Ordinal);
        Assert.Contains("| O2 | Hosting for API: ", open, StringComparison.Ordinal);
        Assert.Contains("| O3 | Reliability of API: How reliable the API must be is not decided yet. (R1) | Not decided yet |", open, StringComparison.Ordinal);
    }
}
