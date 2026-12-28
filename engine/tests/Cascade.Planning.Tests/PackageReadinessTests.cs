using Cascade.Model.Serialization;

namespace Cascade.Planning.Tests;

public sealed class PackageReadinessTests
{
    private static readonly string Root = Path.Combine(AppContext.BaseDirectory, "fixtures", "readiness");

    [Theory]
    [InlineData("empty", true)]
    [InlineData("draft-only", true)]
    [InlineData("configured", true)]
    [InlineData("simple-ready", true)]
    [InlineData("delegated-only", true)]
    [InlineData("contradiction", false)]
    public void Only_a_contradiction_blocks_the_package(string name, bool exportable)
    {
        PackageReadiness readiness = Package(name);

        Assert.Equal(exportable, readiness.Exportable);
        Assert.Equal(exportable, readiness.BlockedReason is null);
    }

    [Theory]
    [InlineData("simple-ready")]
    [InlineData("contradiction")]
    public void Without_a_delivery_design_reference_artifacts_need_configuration_whatever_the_package_readiness(string name)
    {
        PackageReadiness readiness = Package(name);

        Assert.Equal(["infrastructure", "pipeline", "terraform"], readiness.Artifacts.Select(a => a.Id));
        Assert.All(readiness.Artifacts, a =>
        {
            Assert.Equal(ArtifactStatus.NeedsConfiguration, a.Status);
            Assert.False(a.Included);
        });
        Assert.Equal("No deployment design yet. Set one up in Cloud design.", readiness.Artifacts[0].Reason);
        Assert.Equal("No pipeline design yet. Set one up in Pipeline.", readiness.Artifacts[1].Reason);
        Assert.Equal("No deployment design yet. Set one up in Cloud design.", readiness.Artifacts[2].Reason);
    }

    [Fact]
    public void Delegated_decisions_keep_a_design_planning_ready()
    {
        PackageReadiness readiness = Package("delegated-only");

        Assert.Equal(ReadinessLevel.PlanningReady, readiness.Design.Level);
        Assert.Equal(2, readiness.Design.Delegated);
        Assert.Empty(readiness.Design.Open);
    }

    private static PackageReadiness Package(string name)
    {
        CascadeDocument document = CascadeDocumentSerializer.Deserialize(File.ReadAllText(Path.Combine(Root, $"{name}.cascade.json")));
        return PlanReadiness.Package(document, ArchitectureValidator.Validate(document));
    }
}
