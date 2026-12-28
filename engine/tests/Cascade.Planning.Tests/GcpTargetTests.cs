using System.Text.Json.Nodes;
using Cascade.Catalog;
using Cascade.Planning.Package;

namespace Cascade.Planning.Tests;

/// <summary>What design review and the plan say about a design that deploys to Google Cloud.</summary>
public sealed class GcpTargetTests
{
    private static readonly PlanOptions Both = new() { IncludeInfrastructure = true, IncludePipeline = true };

    private static string Content(PlanPackage package, string path) => package.Files.Single(f => f.Path == path).Content;

    private static JsonObject Delivery(JsonObject json) => json["design"]!["delivery"]!.AsObject();

    private static void Host(JsonObject json, string nodeId, string mappingId) =>
        Delivery(json)["services"]!.AsArray().First(r => (string?)r!["id"] == nodeId)!["mappingId"] = mappingId;

    private static void Choose(JsonObject json, string old, string choice)
    {
        foreach (JsonNode? technology in json["design"]!["technologies"]!.AsArray().Where(t => (string?)t!["choice"] == old))
        {
            technology!["choice"] = choice;
        }
    }

    private static string[] Mismatches(CascadeDocument document) =>
        [.. ArchitectureValidator.Validate(document).Issues.Where(i => i.Code == "CAS-W012").Select(i => i.Message)];

    [Fact]
    public void Every_service_has_its_limits_source_and_date()
    {
        string text = Content(PlanPackageBuilder.Build(Fixtures.Load("gcp-services")), "deployment.md");

        Assert.Contains("- Target: Google Cloud (Confirmed)", text, StringComparison.Ordinal);
        Assert.Contains("| Message Broker | Pub/Sub | Confirmed |", text, StringComparison.Ordinal);
        Assert.Contains("- **Cloud Run worker pool**: For background work that pulls its messages; it has no load-balanced endpoint or URL.", text, StringComparison.Ordinal);
        Assert.Contains("No Google Cloud service was matched to these: Mobile App.", text, StringComparison.Ordinal);
        Assert.DoesNotContain("do not match the target", text, StringComparison.Ordinal);
        string[] services = [.. text.Split('\n').Where(l => l.StartsWith("- **", StringComparison.Ordinal))];
        Assert.Equal(17, services.Length);
        Assert.All(services, l =>
        {
            Assert.Matches(@"\[Source\]\(https://(docs\.cloud|firebase)\.google\.com/", l);
            Assert.Matches(@"checked 2026-12-2[58]\.$", l);
        });
    }

    // Cloud Run hosts services and tool servers, with a different limit worth knowing for each.
    [Fact]
    public void A_service_that_hosts_two_kinds_gives_the_note_of_each()
    {
        string text = Content(PlanPackageBuilder.Build(Fixtures.Load("gcp-services")), "deployment.md");

        Assert.Contains("- **Cloud Run**: Runs containers that serve HTTP.", text, StringComparison.Ordinal);
        Assert.Contains("- **Cloud Run**: Hosts MCP servers that use the streamable HTTP transport, not stdio.", text, StringComparison.Ordinal);
    }

    [Fact]
    public void Only_the_workflow_is_offered_and_it_signs_in_without_a_key()
    {
        PlanPackage package = PlanPackageBuilder.Build(Fixtures.WithDeployCommand("gcp-services"), Both);

        Assert.Equal(ArtifactStatus.Unsupported, package.Readiness.Artifacts[0].Status);
        Assert.Equal("The infrastructure template covers Azure only. deployment.md describes your Google Cloud design.", package.Readiness.Artifacts[0].Reason);
        Assert.Contains(package.Files, f => f.Path.EndsWith("deployment.md", StringComparison.Ordinal));
        Assert.True(package.Readiness.Artifacts[1].Included);
        string workflow = Content(package, "reference/github-workflows/delivery.yml");
        Assert.Contains("uses: google-github-actions/auth@9f7340860df7cdfaba9f643d21e26ff0024a5e77 # v3.1.0", workflow, StringComparison.Ordinal);
        Assert.Contains("workload_identity_provider: ${{ vars.GCP_WORKLOAD_IDENTITY_PROVIDER }}", workflow, StringComparison.Ordinal);
        Assert.DoesNotContain("credentials_json", workflow, StringComparison.Ordinal);
        Assert.Equal(2, workflow.Split("id-token: write").Length - 1);
        string readme = Content(package, "reference/README.md");
        Assert.Contains("`GCP_PROJECT_ID`", readme, StringComparison.Ordinal);
        Assert.Contains("`gha-creds-*.json`", readme, StringComparison.Ordinal);
        Assert.Contains("Infrastructure files for Google Cloud, and the command that deploys to it", readme, StringComparison.Ordinal);
        Assert.All(package.Files.Where(f => f.Path != "architecture.json"), f =>
            Assert.DoesNotMatch("(?i)azure|bicep|aws|amazon", f.Content));
    }

    [Fact]
    public void The_pipeline_names_deploy_stages_without_a_command()
    {
        string text = Content(PlanPackageBuilder.Build(Fixtures.Load("gcp-services")), "pipeline.md");

        Assert.Contains("These stages do not say how to deploy: Deploy to Development. Ask which tool deploys to Google Cloud, and add that step.", text, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("proposed", "gcp-login", "Confirm Google Cloud as the deployment target; Sign in to Google Cloud (OIDC) uses it.")]
    [InlineData("confirmed", "aws-login", "Confirm AWS as the deployment target; Sign in to AWS (OIDC) uses it.")]
    public void The_workflow_waits_for_a_sign_in_that_fits_the_target(string status, string action, string reason)
    {
        CascadeDocument document = Fixtures.Mutate("gcp-services", json =>
        {
            Delivery(json)["targetDecision"] = new JsonObject { ["status"] = status, ["source"] = status == "proposed" ? "recommendation" : "user" };
            Delivery(json)["pipeline"]!["stages"]![3]!["steps"]![1]!["action"] = action;
        });

        ReferenceArtifact pipeline = PlanPackageBuilder.Build(document, Both).Readiness.Artifacts[1];
        Assert.Equal(ArtifactStatus.NeedsConfiguration, pipeline.Status);
        Assert.Equal(reason, pipeline.Reason);
    }

    [Fact]
    public void A_service_or_runtime_of_another_cloud_is_reported()
    {
        CascadeDocument document = Fixtures.Mutate("gcp-services", json =>
        {
            Host(json, "n-api", "aws-ecs-fargate");
            Choose(json, "gcp-functions-dotnet10", "aws-lambda-dotnet10");
        });

        Assert.Equal(
            [
                "Notification API is hosted on Amazon ECS on Fargate, which is for AWS, but the deployment target is Google Cloud.",
                "Report Function uses C# · .NET 10 (AWS Lambda), which is for AWS, but the deployment target is Google Cloud.",
            ],
            Mismatches(document));
    }

    [Theory]
    [InlineData("amqplib")]
    [InlineData("pika")]
    [InlineData("spring-amqp")]
    [InlineData("rabbitmq")]
    [InlineData("azure-service-bus-js")]
    public void A_client_that_does_not_speak_to_pubsub_is_reported_in_review_and_in_the_plan(string client)
    {
        CascadeDocument document = Fixtures.Mutate("gcp-services", json => Choose(json, "google-cloud-pubsub-js", client));

        string[] messages = Mismatches(document);
        Assert.Equal(2, messages.Length);
        Assert.All(messages, m => Assert.Contains(" does not work with Pub/Sub, which hosts Message Broker.", m, StringComparison.Ordinal));
        Assert.Contains("does not work with Pub/Sub", Content(PlanPackageBuilder.Build(document), "deployment.md"), StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("google-cloud-pubsub-dotnet")]
    [InlineData("google-cloud-pubsub-js")]
    [InlineData("google-cloud-pubsub-python")]
    [InlineData("google-cloud-pubsub-java")]
    public void A_pubsub_client_fits_pubsub_and_no_other_broker_service(string client)
    {
        Assert.Empty(Mismatches(Fixtures.Mutate("gcp-services", json => Choose(json, "google-cloud-pubsub-js", client))));

        string[] onAws = Mismatches(Fixtures.Mutate("aws-services", json => Choose(json, "amqplib", client)));
        Assert.Equal(2, onAws.Length);
        Assert.All(onAws, m => Assert.Contains(" does not work with Amazon MQ for RabbitMQ", m, StringComparison.Ordinal));
    }

    [Fact]
    public void The_catalog_refuses_a_broker_service_with_an_unknown_client()
    {
        CatalogSet embedded = CatalogSet.Embedded;
        CatalogSet With(params string[] clients) => new(
            embedded.Dependencies,
            embedded.Providers with
            {
                Targets = [.. embedded.Providers.Targets.Select(t => t with { Mappings = [.. t.Mappings.Select(m => m.MappingId == "gcp-pubsub" ? m with { Clients = clients } : m)] })],
            },
            embedded.Practices, embedded.Pipeline);

        Assert.NotNull(With("google-cloud-pubsub-js"));
        Assert.Throws<CatalogFormatException>(() => With("no-such-client"));
        Assert.Throws<CatalogFormatException>(() => With("fastify"));
        Assert.Throws<CatalogFormatException>(() => With());
    }
}
