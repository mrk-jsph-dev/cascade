using System.Text.Json.Nodes;
using Cascade.Model.Serialization;
using Cascade.Planning.Package;

namespace Cascade.Planning.Tests;

/// <summary>The plan of one design of a project: what it holds, what it leaves out, and what it never says.</summary>
public sealed class StandalonePlanTests
{
    // Words of an architecture or its simulation. None of them says anything about a cloud or a pipeline.
    private static readonly string[] ArchitectureWords =
        ["architecture style", "technical stack", "technology stack", "technology choices", "engineering patterns", "quality requirements", "scenario", "traffic source", "business requirements", "no components"];

    private static PlanPackage Plan(string name, DesignArea? design) => Plan(Fixtures.Load(name), design);

    private static PlanPackage Plan(CascadeDocument document, DesignArea? design) =>
        PlanPackageBuilder.Build(document, new PlanOptions { Design = design, IncludeInfrastructure = true, IncludePipeline = true, IncludeTerraform = true });

    private static string Text(PlanPackage package, string path) => Assert.Single(package.Files, f => f.Path == path).Content;

    private static JsonObject Delivery(JsonObject json) => json["design"]!["delivery"]!.AsObject();

    [Theory]
    [InlineData("cloud-only", null)]
    [InlineData("pipeline-only", null)]
    [InlineData("cloud-azure", DesignArea.Cloud)]
    [InlineData("cloud-azure", DesignArea.Pipeline)]
    [InlineData("pipeline-aws", DesignArea.Cloud)]
    [InlineData("pipeline-aws", DesignArea.Pipeline)]
    [InlineData("gcp-services", DesignArea.Cloud)]
    [InlineData("terraform-names-gcp", DesignArea.Pipeline)]
    [InlineData("delivery-open", DesignArea.Cloud)]
    [InlineData("delivery-open", DesignArea.Pipeline)]
    public void A_cloud_or_pipeline_plan_never_speaks_of_an_architecture(string name, DesignArea? design)
    {
        PlanPackage package = Plan(name, design);

        Assert.True(package.Readiness.Exportable);
        Assert.NotNull(package.Design);
        Assert.All(package.Files.Where(f => f.Path != "design.json"), f =>
            Assert.All(ArchitectureWords, word => Assert.DoesNotContain(word, f.Content, StringComparison.OrdinalIgnoreCase)));
        Assert.DoesNotContain(package.Files, f => f.Path.StartsWith("architecture", StringComparison.Ordinal) || f.Path == "technical-design.md");
    }

    [Theory]
    [InlineData("cloud-only")]
    [InlineData("pipeline-only")]
    public void A_design_that_refers_to_no_component_never_mentions_one(string name)
    {
        PlanPackage package = Plan(name, null);

        string[] texts = [.. package.Files.Where(f => f.Path != "design.json").Select(f => f.Content), .. package.Readiness.Artifacts.Select(a => a.Reason ?? "")];
        Assert.All(texts, text => Assert.All(["component", "architect"], word => Assert.DoesNotContain(word, text, StringComparison.OrdinalIgnoreCase)));
    }

    [Theory]
    [InlineData(DesignArea.Architecture, "delivery-with-a-cloud-design-architecture-plan", "")]
    [InlineData(DesignArea.Cloud, "delivery-with-a-cloud-design-cloud-plan", "infrastructure terraform")]
    [InlineData(DesignArea.Pipeline, "delivery-with-a-cloud-design-pipeline-plan", "pipeline")]
    [InlineData(null, "delivery-with-a-cloud-design-technical-and-non-functional-plan", "infrastructure pipeline terraform")]
    public void Each_plan_has_its_own_name_and_offers_only_its_own_files(DesignArea? design, string root, string artifacts)
    {
        PlanPackage package = Plan("cloud-azure", design);

        Assert.Equal((root, design), (package.Root, package.Design));
        Assert.Equal(artifacts, string.Join(' ', package.Readiness.Artifacts.Select(a => a.Id)));
    }

    [Fact]
    public void The_files_of_one_design_are_the_ones_the_whole_plan_has()
    {
        PlanPackage whole = Plan("cloud-azure", null);

        Assert.All(new[] { DesignArea.Cloud, DesignArea.Pipeline }, design =>
        {
            PlanFile[] files = [.. Plan("cloud-azure", design).Files.Where(f => f.Path.StartsWith("reference/", StringComparison.Ordinal) && f.Path != "reference/README.md")];
            Assert.NotEmpty(files);
            Assert.All(files, f => Assert.Equal(Text(whole, f.Path), f.Content));
        });
    }

    [Fact]
    public void An_architecture_on_its_own_keeps_its_plan_whichever_way_it_is_asked_for()
    {
        CascadeDocument document = Fixtures.Load("simple-ready");

        Assert.Equal(PlanPackageBuilder.CreateArchive(Plan(document, null)), PlanPackageBuilder.CreateArchive(Plan(document, DesignArea.Architecture)));
    }

    [Fact]
    public void A_design_the_project_does_not_have_is_refused()
    {
        PlanPackage package = Plan("simple-ready", DesignArea.Cloud);

        Assert.Equal((false, "This project has no cloud design."), (package.Readiness.Exportable, package.Readiness.BlockedReason));
        Assert.Empty(package.Files);
    }

    [Fact]
    public void An_error_in_one_design_blocks_only_that_plan_and_the_whole_one()
    {
        CascadeDocument document = Fixtures.Mutate("cloud-azure", json => Delivery(json)["pipeline"]!["stages"]![0]!["dependsOn"] = new JsonArray("no-such-stage"));

        Assert.Equal("The pipeline design has blocking errors. Fix them in Pipeline review before generating a plan.", Plan(document, DesignArea.Pipeline).Readiness.BlockedReason);
        Assert.False(Plan(document, null).Readiness.Exportable);
        Assert.True(Plan(document, DesignArea.Cloud).Readiness.Exportable);
        Assert.True(Plan(document, DesignArea.Architecture).Readiness.Exportable);
    }

    [Fact]
    public void An_error_in_the_cloud_design_leaves_the_other_plans_available()
    {
        CascadeDocument document = Fixtures.Mutate("cloud-azure", json => Delivery(json)["services"]![0]!["nodeIds"] = new JsonArray("no-such-component"));

        Assert.Equal("The cloud design has blocking errors. Fix them in Cloud review before generating a plan.", Plan(document, DesignArea.Cloud).Readiness.BlockedReason);
        Assert.False(Plan(document, null).Readiness.Exportable);
        Assert.True(Plan(document, DesignArea.Pipeline).Readiness.Exportable);
        Assert.True(Plan(document, DesignArea.Architecture).Readiness.Exportable);
    }

    [Fact]
    public void The_data_of_one_design_holds_only_the_components_it_refers_to()
    {
        CascadeDocument pipeline = CascadeDocumentSerializer.Deserialize(Text(Plan("pipeline-aws", DesignArea.Pipeline), "design.json"));

        Assert.Equal(["n-gateway", "n-api", "n-status"], pipeline.Nodes.Select(n => n.Id));
        Assert.Empty(pipeline.Edges);
        Assert.Empty(pipeline.Design.Delivery.Services);
        Assert.Equal(Fixtures.Load("pipeline-aws").Design.Delivery.Pipeline.Stages.Select(s => s.Id), pipeline.Design.Delivery.Pipeline.Stages.Select(s => s.Id));
    }

    [Fact]
    public void A_pipeline_plan_names_what_other_designs_decide()
    {
        string text = Text(Plan("pipeline-aws", DesignArea.Pipeline), "pipeline.md");

        Assert.Contains("- Cloud: AWS (Confirmed)", text, StringComparison.Ordinal);
        Assert.Contains("Notification API (Service): runs on Amazon ECS on Fargate (Confirmed)", text, StringComparison.Ordinal);
    }

    [Fact]
    public void A_design_without_a_page_of_its_own_is_drawn_on_one()
    {
        PlanPackage package = Plan("delivery", DesignArea.Pipeline);

        Assert.Contains("pipeline.svg", package.Files.Select(f => f.Path));
        CascadeDocument copy = CascadeDocumentSerializer.Deserialize(Text(package, "design.json"));
        Page page = Assert.Single(copy.Pages);
        Assert.Equal(PageKind.Pipeline, page.Kind);
        Assert.Equal(copy.Design.Delivery.Pipeline.Stages.Count, page.Layout.Stages!.Select(s => (s.X, s.Y)).Distinct().Count());
        // Every stage is to the right of the ones it waits for.
        Assert.All(copy.Design.Delivery.Pipeline.Stages, s => Assert.All(s.DependsOn, d =>
            Assert.True(page.Layout.Stages!.Single(p => p.StageId == d).X < page.Layout.Stages!.Single(p => p.StageId == s.Id).X)));
    }

    [Fact]
    public void A_change_plan_of_one_design_lists_only_its_own_changes()
    {
        CascadeDocument after = Fixtures.Mutate("cloud-azure", json =>
        {
            json["nodes"]![1]!["name"] = "Renamed component";
            Delivery(json)["services"]![7]!["name"] = "Renamed service";
            Delivery(json)["pipeline"]!["stages"]![0]!["name"] = "Renamed stage";
        });
        PlanPackage Change(DesignArea design) => PlanPackageBuilder.BuildChange(Fixtures.Load("cloud-azure"), after, new PlanOptions { Design = design });
        string pipeline = Text(Change(DesignArea.Pipeline), "CHANGES.md");
        string cloud = Text(Change(DesignArea.Cloud), "CHANGES.md");

        Assert.Equal("delivery-with-a-cloud-design-pipeline-change-plan", Change(DesignArea.Pipeline).Root);
        Assert.Contains("“Renamed stage”", pipeline, StringComparison.Ordinal);
        Assert.DoesNotContain("“Renamed service”", pipeline, StringComparison.Ordinal);
        Assert.Contains("“Renamed service”", cloud, StringComparison.Ordinal);
        Assert.DoesNotContain("“Renamed stage”", cloud, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData(DesignArea.Cloud, DesignArea.Pipeline)]
    [InlineData(DesignArea.Pipeline, DesignArea.Cloud)]
    [InlineData(DesignArea.Cloud, DesignArea.Architecture)]
    public void The_data_of_another_design_is_not_an_earlier_version(DesignArea earlier, DesignArea design)
    {
        CascadeDocument document = Fixtures.Load("cloud-azure");
        CascadeDocument other = CascadeDocumentSerializer.Deserialize(Text(Plan(document, earlier), "design.json"));

        PlanPackage package = PlanPackageBuilder.BuildChange(other, document, new PlanOptions { Design = design });

        Assert.False(package.Readiness.Exportable);
        Assert.StartsWith("The earlier design has no ", package.Readiness.BlockedReason, StringComparison.Ordinal);
    }

    [Fact]
    public void Unchanged_design_data_leaves_nothing_to_plan()
    {
        CascadeDocument document = Fixtures.Load("cloud-azure");
        CascadeDocument saved = CascadeDocumentSerializer.Deserialize(Text(Plan(document, DesignArea.Cloud), "design.json"));

        PlanPackage package = PlanPackageBuilder.BuildChange(saved, document, new PlanOptions { Design = DesignArea.Cloud });

        Assert.StartsWith("There is nothing to plan.", package.Readiness.BlockedReason, StringComparison.Ordinal);
    }
}
