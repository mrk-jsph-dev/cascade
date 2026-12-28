using System.Text.Json.Nodes;
using Cascade.Catalog;
using Cascade.Catalog.Data;
using Cascade.Catalog.Resolution;
using Cascade.Planning.Package;

namespace Cascade.Planning.Tests;

/// <summary>What design review and the plan say about a design that deploys to AWS.</summary>
public sealed class AwsTargetTests
{
    private static readonly PlanOptions Both = new() { IncludeInfrastructure = true, IncludePipeline = true };

    private static string Content(PlanPackage package, string path) => package.Files.Single(f => f.Path == path).Content;

    private static JsonObject Delivery(JsonObject json) => json["design"]!["delivery"]!.AsObject();

    private static JsonObject Resource(JsonObject json, string nodeId) =>
        Delivery(json)["services"]!.AsArray().First(r => (string?)r!["id"] == nodeId)!.AsObject();

    private static JsonObject Technology(JsonObject json, string choice) =>
        json["design"]!["technologies"]!.AsArray().First(t => (string?)t!["choice"] == choice)!.AsObject();

    private static string[] Mismatches(CascadeDocument document) =>
        [.. ArchitectureValidator.Validate(document).Issues.Where(i => i.Code == "CAS-W012").Select(i => i.Message)];

    [Fact]
    public void Every_service_has_its_limits_source_and_date()
    {
        string text = Content(PlanPackageBuilder.Build(Fixtures.Load("aws-services")), "deployment.md");

        Assert.Contains("| Message Broker | Amazon MQ for RabbitMQ | Confirmed |", text, StringComparison.Ordinal);
        Assert.Contains("- **AWS Lambda**: A function can run for up to 30 minutes", text, StringComparison.Ordinal);
        Assert.Equal(15, text.Split('\n').Count(l => l.Contains("[Source](https://docs.aws.amazon.com/", StringComparison.Ordinal) && (l.EndsWith("checked 2026-12-25.", StringComparison.Ordinal) || l.EndsWith("checked 2026-12-28.", StringComparison.Ordinal))));
        Assert.Contains("No AWS service was matched to these: Mobile App.", text, StringComparison.Ordinal);
        Assert.DoesNotContain("do not match the target", text, StringComparison.Ordinal);
    }

    [Fact]
    public void Only_the_workflow_is_offered_and_it_signs_in_with_a_role()
    {
        PlanPackage package = PlanPackageBuilder.Build(Fixtures.WithDeployCommand("aws-services"), Both);

        Assert.Equal(ArtifactStatus.Unsupported, package.Readiness.Artifacts[0].Status);
        Assert.Equal("The infrastructure template covers Azure only. deployment.md describes your AWS design.", package.Readiness.Artifacts[0].Reason);
        Assert.Contains(package.Files, f => f.Path.EndsWith("deployment.md", StringComparison.Ordinal));
        Assert.True(package.Readiness.Artifacts[1].Included);
        string workflow = Content(package, "reference/github-workflows/delivery.yml");
        Assert.Contains("uses: aws-actions/configure-aws-credentials@789683517d297d8e6dae7a179e3ab5483a61a739 # v6.3.3", workflow, StringComparison.Ordinal);
        Assert.Contains("role-to-assume: ${{ vars.AWS_ROLE_TO_ASSUME }}", workflow, StringComparison.Ordinal);
        Assert.Equal(2, workflow.Split("id-token: write").Length - 1);
        Assert.Contains("`AWS_REGION`", Content(package, "reference/README.md"), StringComparison.Ordinal);
        Assert.All(package.Files.Where(f => f.Path != "architecture.json"), f =>
        {
            Assert.DoesNotContain("azure", f.Content, StringComparison.OrdinalIgnoreCase);
            Assert.DoesNotContain("bicep", f.Content, StringComparison.OrdinalIgnoreCase);
        });
    }

    [Fact]
    public void A_blocked_design_is_not_told_about_a_document_it_does_not_get()
    {
        CascadeDocument document = Fixtures.Load("aws-services");
        ValidationReport report = ArchitectureValidator.Validate(document);
        ValidationIssue error = report.Issues.Count > 0 ? report.Issues[0] : throw new InvalidOperationException("The fixture has no finding to turn into an error.");
        ValidationReport blocked = report with { Issues = [error with { Severity = IssueSeverity.Error, Scope = RuleScope.Model }] };

        PackageReadiness readiness = PlanReadiness.Package(document, blocked);

        Assert.False(readiness.Exportable);
        Assert.Equal("The infrastructure template covers Azure only.", readiness.Artifacts[0].Reason);
    }

    [Fact]
    public void The_pipeline_names_deploy_stages_without_a_command()
    {
        string text = Content(PlanPackageBuilder.Build(Fixtures.Load("aws-services")), "pipeline.md");

        Assert.Contains("These stages do not say how to deploy: Deploy to Development.", text, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("target-proposed", "Confirm AWS as the deployment target; Sign in to AWS (OIDC) uses it.")]
    [InlineData("azure-login", "Confirm Azure as the deployment target; Sign in to Azure (OIDC) uses it.")]
    [InlineData("bicep-step", "Remove Deploy infrastructure (Bicep) from Deploy to Development; the template covers Azure only.")]
    public void The_workflow_waits_for_steps_that_fit_the_target(string change, string reason)
    {
        CascadeDocument document = Fixtures.Mutate("aws-services", json =>
        {
            JsonArray steps = Delivery(json)["pipeline"]!["stages"]![3]!["steps"]!.AsArray();
            switch (change)
            {
                case "target-proposed":
                    Delivery(json)["targetDecision"] = new JsonObject { ["status"] = "proposed", ["source"] = "recommendation" };
                    break;
                case "azure-login":
                    steps[1]!["action"] = "azure-login";
                    break;
                case "bicep-step":
                    steps.Add(new JsonObject { ["id"] = "st-bicep", ["action"] = "deploy-infrastructure" });
                    break;
            }
        });

        ReferenceArtifact pipeline = PlanPackageBuilder.Build(document, Both).Readiness.Artifacts[1];
        Assert.Equal(ArtifactStatus.NeedsConfiguration, pipeline.Status);
        Assert.Equal(reason, pipeline.Reason);
    }

    [Fact]
    public void A_service_of_the_other_cloud_is_reported_in_review_and_in_the_plan()
    {
        CascadeDocument document = Fixtures.Mutate("aws-services", json =>
        {
            Resource(json, "n-api")["mappingId"] = "azure-container-apps";
            Technology(json, "aws-lambda-dotnet10")["choice"] = "azure-functions-dotnet-isolated";
        });

        Assert.Equal(
            [
                "Notification API is hosted on Container Apps, which is for Azure, but the deployment target is AWS.",
                "Report Function uses C# · .NET 10 (isolated worker), which is for Azure, but the deployment target is AWS.",
            ],
            Mismatches(document));
        Assert.Contains("## Choices that do not match the target", Content(PlanPackageBuilder.Build(document), "deployment.md"), StringComparison.Ordinal);
    }

    [Fact]
    public void A_messaging_client_for_another_broker_service_is_reported()
    {
        CascadeDocument document = Fixtures.Mutate("aws-services", json => Technology(json, "amqplib")["choice"] = "azure-service-bus-js");

        string message = Assert.Single(Mismatches(document));
        Assert.StartsWith("Azure Service Bus client 7 does not work with Amazon MQ for RabbitMQ, which hosts Message Broker.", message, StringComparison.Ordinal);
    }

    [Fact]
    public void Existing_designs_get_no_new_warning()
    {
        foreach (string path in Directory.EnumerateFiles(Fixtures.Root, "*.cascade.json"))
        {
            string name = Path.GetFileName(path).Replace(".cascade.json", string.Empty, StringComparison.Ordinal);
            Assert.Empty(Mismatches(Fixtures.Load(name)));
        }
    }

    // Another cloud should need catalog data, not code: review follows whatever targets the catalog lists.
    [Fact]
    public void Review_follows_a_target_the_code_does_not_know()
    {
        CatalogSet embedded = CatalogSet.Embedded;
        ProviderMapping mapping = new() { Semantics = "service", MappingId = "example-run", Label = "Example Run", Container = true, Source = "https://example.com/run", VerifiedOn = "2026-12-25" };
        CloudServiceEntry service = new() { Id = "example-run", Label = "Example Run", Category = "compute", Icon = "service", Runs = ["service"], Container = true, Source = "https://example.com/run", VerifiedOn = "2026-12-25", Note = "Runs containers." };
        DeploymentTargetEntry extra = new() { Id = "example", Label = "Example Cloud", Status = SupportStatus.Supported, RequiredTransports = [], Mappings = [mapping], Services = [service] };
        CatalogSet With(DeploymentTargetEntry target) => new(embedded.Dependencies, embedded.Providers with { Targets = [.. embedded.Providers.Targets, target] }, embedded.Practices, embedded.Pipeline);
        CascadeDocument document = Fixtures.Mutate("aws-services", json => Resource(json, "n-api")["mappingId"] = "example-run");

        Assert.Equal(
            "Notification API is hosted on Example Run, which is for Example Cloud, but the deployment target is AWS.",
            Assert.Single(HostingFit.Misfits(document, With(extra))).Message);
        Assert.Throws<CatalogFormatException>(() => With(extra with { Mappings = [mapping with { Source = null }] }));
        Assert.Throws<CatalogFormatException>(() => With(extra with { Mappings = [mapping with { VerifiedOn = null }] }));
        Assert.Throws<CatalogFormatException>(() => With(extra with { Services = null }));
        foreach (CloudServiceEntry wrong in (CloudServiceEntry[])[service with { Source = "http://example.com/run" }, service with { VerifiedOn = "today" }, service with { Note = " " }, service with { Category = "other" }, service with { Icon = "logo" }, service with { Label = "Another name" }, service with { Runs = null }, service with { Id = "azure-container-apps" }])
        {
            Assert.Throws<CatalogFormatException>(() => With(extra with { Services = [wrong] }));
        }
    }
}
