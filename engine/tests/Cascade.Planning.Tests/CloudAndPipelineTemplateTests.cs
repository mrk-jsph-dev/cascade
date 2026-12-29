using Cascade.Model.Serialization;
using Cascade.Planning.Package;
using Cascade.Planning.References;

namespace Cascade.Planning.Tests;

/// <summary>
/// Whole cloud and pipeline designs, the gallery's (packages/model/templates) and one for each other cloud and
/// pipeline shape (fixtures/designs): which designs each holds, that its review is clean, and that its plan and
/// example files are complete, so the gallery's description stays true.
/// </summary>
public sealed class CloudAndPipelineTemplateTests
{
    private static CascadeDocument Load(string name) =>
        CascadeDocumentSerializer.Deserialize(File.ReadAllText(TemplateFiles.Find(name)));

    private static string Content(PlanPackage package, string path) => package.Files.Single(f => f.Path == path).Content;

    [Theory]
    [InlineData("web-app-azure", "Cloud")]
    [InlineData("web-app-aws", "Cloud")]
    [InlineData("web-app-google-cloud", "Cloud")]
    [InlineData("pull-request-checks", "Pipeline")]
    [InlineData("build-and-deploy-container", "Cloud Pipeline")]
    [InlineData("tagged-release", "Cloud Pipeline")]
    public void The_template_holds_its_designs_and_their_review_finds_nothing(string name, string areas)
    {
        CascadeDocument document = Load(name);

        Assert.Equal(areas, string.Join(' ', DesignAreas.Of(document)));
        Assert.DoesNotContain(ArchitectureValidator.Validate(document).Issues, i => i.Area != DesignArea.Architecture);
        PlanPackage package = PlanPackageBuilder.Build(document);
        Assert.True(package.Readiness.Exportable);
        // The plan's design file has everything but the drawings, which are in the diagram.
        CascadeDocument withoutDrawings = document with { Pages = [.. document.Pages.Select(page => page with { Annotations = [] })] };
        Assert.Equal(CascadeDocumentSerializer.Serialize(withoutDrawings), CascadeDocumentSerializer.Serialize(CascadeDocumentSerializer.Deserialize(Content(package, "design.json"))));
    }

    [Theory]
    [InlineData("web-app-azure", "azurerm_container_app", "azurerm_postgresql_flexible_server")]
    [InlineData("web-app-aws", "aws_ecs_service", "aws_db_instance")]
    [InlineData("web-app-google-cloud", "google_cloud_run_v2_service", "google_sql_database_instance")]
    public void The_terraform_files_cover_the_web_app_and_the_database(string name, string app, string database)
    {
        string main = Content(PlanPackageBuilder.Build(Load(name), new PlanOptions { IncludeTerraform = true }), "reference/terraform/main.tf");

        Assert.Contains($"resource \"{app}\"", main, StringComparison.Ordinal);
        Assert.Contains($"resource \"{database}\"", main, StringComparison.Ordinal);
    }

    [Fact]
    public void The_aws_files_create_the_load_balancer() =>
        Assert.Contains("resource \"aws_lb\"", Content(PlanPackageBuilder.Build(Load("web-app-aws"), new PlanOptions { IncludeTerraform = true }), "reference/terraform/main.tf"), StringComparison.Ordinal);

    [Fact]
    public void The_google_files_allow_all_traffic_and_create_no_load_balancer()
    {
        string main = Content(PlanPackageBuilder.Build(Load("web-app-google-cloud"), new PlanOptions { IncludeTerraform = true }), "reference/terraform/main.tf");

        Assert.Contains("\"INGRESS_TRAFFIC_ALL\"", main, StringComparison.Ordinal);
        Assert.DoesNotContain("google_compute_", main, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("pull-request-checks", 0)]
    [InlineData("build-and-deploy-container", 1)]
    [InlineData("tagged-release", 3)]
    public void The_workflow_stops_at_the_steps_the_guide_says_are_unwritten(string name, int unwritten)
    {
        string workflow = Content(PlanPackageBuilder.Build(Load(name), new PlanOptions { IncludePipeline = true }), ReferenceArtifacts.WorkflowPath);

        Assert.Equal(unwritten, workflow.Split("This step is not written yet").Length - 1);
    }

    /// <summary>The guide names what the workflow reads, so each of those names has to be in the workflow, and no other.</summary>
    [Theory]
    [InlineData("build-and-deploy-container")]
    [InlineData("tagged-release")]
    public void The_guide_says_which_values_the_workflow_does_not_read(string name)
    {
        PlanPackage package = PlanPackageBuilder.Build(Load(name), new PlanOptions { IncludeInfrastructure = true, IncludePipeline = true });
        string guide = Content(package, "reference/README.md");
        string workflow = Content(package, ReferenceArtifacts.WorkflowPath);
        string parameters = Content(package, "reference/infra/main.bicepparam");
        (string Name, bool Template)[] values = [.. guide.Split('\n')
            .Where(line => line.EndsWith('|') && (line.Contains("| Variable |", StringComparison.Ordinal) || line.Contains("| Secret |", StringComparison.Ordinal)))
            .Select(line => (line.Split('`')[1], line.Contains("Template parameter", StringComparison.Ordinal)))];

        Assert.Contains(values, v => v.Template);
        Assert.Contains("of the same name, except the template parameters;", guide, StringComparison.Ordinal);
        Assert.All(values, v => Assert.Equal(!v.Template, workflow.Contains($"vars.{v.Name} ", StringComparison.Ordinal) || workflow.Contains($"secrets.{v.Name} ", StringComparison.Ordinal)));
        Assert.All(values.Where(v => v.Template), v => Assert.Contains($"'{v.Name}'", parameters, StringComparison.Ordinal));
    }
}
