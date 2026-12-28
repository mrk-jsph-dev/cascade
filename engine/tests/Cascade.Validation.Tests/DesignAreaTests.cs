namespace Cascade.Validation.Tests;

public sealed class DesignAreaTests
{
    private const string GoodPipeline = """
        [{"id":"st-b","name":"Build","kind":"build","dependsOn":[],"steps":[{"id":"sp-a","action":"image-build","nodeId":"n-orders"},{"id":"sp-b","action":"image-scan","nodeId":"n-orders"}]},
         {"id":"st-t","name":"Test","kind":"test","dependsOn":["st-b"],"steps":[{"id":"sp-c","action":"test","tool":"npm"}]},
         {"id":"st-d","name":"Deploy to Test","kind":"deploy","dependsOn":["st-t"],"environmentId":"env-test","steps":[{"id":"sp-d","action":"deploy-app","nodeId":"n-orders"}]},
         {"id":"st-p","name":"Deploy to Production","kind":"deploy","dependsOn":["st-d"],"environmentId":"env-prod","steps":[{"id":"sp-e","action":"deploy-app","nodeId":"n-orders"}]},
         {"id":"st-c","name":"Check","kind":"test","dependsOn":["st-p"],"steps":[{"id":"sp-f","action":"smoke-test"}]}]
        """;

    private static string[] Codes(CascadeDocument document) => [.. ArchitectureValidator.Validate(document).Issues.Select(i => i.Code)];

    [Fact]
    public void A_pipeline_that_tests_scans_and_checks_has_no_pipeline_issues()
    {
        Assert.DoesNotContain(ArchitectureValidator.Validate(Violations.Pipeline(GoodPipeline)).Issues, i => i.Area == DesignArea.Pipeline);
    }

    [Fact]
    public void A_cloud_design_that_answers_the_questions_has_only_the_components_without_a_service_left()
    {
        CascadeDocument document = Violations.Cloud(
            """
            [{"id":"s-app","mappingId":"azure-container-apps","decision":D,"nodeIds":["n-orders"],"scaling":{"minReplicas":2,"maxReplicas":5},"environments":[]},
             {"id":"s-db","mappingId":"azure-postgresql-flexible","decision":D,"nodeIds":["n-orders-db"],"environments":[{"environmentId":"env-prod","used":true}]},
             {"id":"s-vault","mappingId":"azure-key-vault","decision":D,"nodeIds":[],"environments":[]},
             {"id":"s-files","mappingId":"azure-blob-storage","decision":D,"nodeIds":[],"environments":[]},
             {"id":"s-logs","mappingId":"azure-monitor","decision":D,"nodeIds":[],"environments":[]}]
            """,
            """[{"id":"c-a","from":"s-app","to":"s-files","label":"stores files"}]""");

        Assert.Equal(["CAS-W017"], ArchitectureValidator.Validate(document).Issues.Where(i => i.Area == DesignArea.Cloud).Select(i => i.Code));
    }

    [Theory]
    [InlineData("azure-container-apps", 1, true)]
    [InlineData("azure-container-apps", 2, false)]
    [InlineData("gcp-cloud-run", 2, true)]
    [InlineData("gcp-cloud-run", 3, false)]
    [InlineData("aws-ecs-fargate", 1, false)]
    public void Too_few_copies_follows_the_number_of_each_provider(string service, int copies, bool reported)
    {
        string services = $$"""[{"id":"s-a","mappingId":"{{service}}","decision":D,"nodeIds":[],"scaling":{"minReplicas":{{copies}},"maxReplicas":9},"environments":[]}]""";

        Assert.Equal(reported, Codes(Violations.Cloud(services)).Contains("CAS-W019"));
    }

    [Fact]
    public void Production_scaling_of_its_own_counts_before_the_general_one()
    {
        CascadeDocument document = Violations.Cloud("""[{"id":"s-a","mappingId":"azure-container-apps","decision":D,"nodeIds":[],"scaling":{"minReplicas":0,"maxReplicas":2},"environments":[{"environmentId":"env-prod","used":true,"scaling":{"minReplicas":2,"maxReplicas":4}}]}]""");

        Assert.DoesNotContain("CAS-W019", Codes(document));
    }

    [Theory]
    [InlineData("deploy-app", false)]
    [InlineData("terraform-apply", false)]
    [InlineData("roll-back", false)]
    [InlineData("time-travel", false)]
    [InlineData("terraform-plan", true)]
    [InlineData("manual-approval", true)]
    [InlineData("gcp-login", true)]
    public void A_deploy_stage_needs_a_step_that_deploys(string action, bool reported)
    {
        CascadeDocument document = Violations.Pipeline($$"""[{"id":"st-a","name":"Ship","kind":"deploy","dependsOn":[],"environmentId":"env-test","steps":[{"id":"sp-a","action":"{{action}}"}]}]""");

        Assert.Equal(reported, Codes(document).Contains("CAS-W021"));
    }

    [Fact]
    public void An_own_step_may_deploy()
    {
        CascadeDocument document = Violations.Pipeline("""[{"id":"st-a","name":"Ship","kind":"deploy","dependsOn":[],"environmentId":"env-test","steps":[{"id":"sp-a","action":"other","name":"Deploy"}]}]""");

        Assert.DoesNotContain("CAS-W021", Codes(document));
    }

    [Fact]
    public void Issues_name_the_stage_or_service_they_are_about()
    {
        ValidationIssue stage = ArchitectureValidator.Validate(Violations.ByCode["CAS-W009"]()).Issues.Single(i => i.Code == "CAS-W009");
        ValidationIssue service = ArchitectureValidator.Validate(Violations.ByCode["CAS-W019"]()).Issues.Single(i => i.Code == "CAS-W019");

        Assert.Equal((DesignArea.Pipeline, "st-a"), (stage.Area, stage.Target.StageId));
        Assert.Equal((DesignArea.Cloud, "s-a"), (service.Area, service.Target.ServiceId));
    }

    [Fact]
    public void Simulation_and_practice_issues_belong_to_the_architecture()
    {
        Assert.All(RuleCatalog.All.Where(r => r.Scope != RuleScope.Model), r => Assert.Equal(DesignArea.Architecture, r.Area));
    }

    [Fact]
    public void A_rule_with_sources_says_when_they_were_read_and_links_over_https()
    {
        Assert.All(RuleCatalog.All, r =>
        {
            Assert.Equal(r.Sources is null, r.VerifiedOn is null);
            Assert.All(r.Sources ?? [], u => Assert.StartsWith("https://", u, StringComparison.Ordinal));
        });
    }

    [Fact]
    public void A_rule_that_says_who_advises_something_names_its_source()
    {
        string[] advisers = ["Microsoft", "Google", "AWS", "NIST", "clouds advise"];

        Assert.All(RuleCatalog.All.Where(r => advisers.Any(a => r.Rationale.Contains(a, StringComparison.Ordinal))), r => Assert.NotEmpty(r.Sources ?? []));
    }
}
