using Cascade.Model.Serialization;
using Cascade.Planning.Package;

namespace Cascade.Planning.Tests;

/// <summary>
/// Representative designs for release qualification: CRUD, modular monolith, event-driven and
/// distributed (built through the editor's commands in apps/web/tests/unit/release), plus the
/// container-hosted delivery design. Each validates without errors and exports a complete,
/// deterministic plan package.
/// </summary>
public sealed class ReleaseDesignTests
{
    private static CascadeDocument Load(string name) => name == "container-based"
        ? Fixtures.Load("delivery")
        : CascadeDocumentSerializer.Deserialize(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "fixtures", "release", $"{name}.cascade.json")));

    [Theory]
    [InlineData("crud")]
    [InlineData("modular-monolith")]
    [InlineData("event-driven")]
    [InlineData("distributed")]
    [InlineData("container-based")]
    public void The_design_validates_and_exports_a_deterministic_plan_with_a_diagram(string name)
    {
        CascadeDocument document = Load(name);
        ValidationReport report = ArchitectureValidator.Validate(document);
        Assert.Empty(report.Issues.Where(i => i.Severity == IssueSeverity.Error).Select(i => $"{i.Code} {i.Scope}: {i.Message}"));

        PlanPackage package = PlanPackageBuilder.Build(document);
        string[] paths = [.. package.Files.Select(f => f.Path)];
        Assert.Contains("README.md", paths);
        Assert.Contains("PLAN-PROMPT.md", paths);
        Assert.Contains("technical-design.md", paths);
        Assert.Contains("architecture.json", paths);
        Assert.Contains("architecture.svg", paths);
        Assert.Equal(PlanPackageBuilder.CreateArchive(package), PlanPackageBuilder.CreateArchive(PlanPackageBuilder.Build(Load(name))));
    }
}
