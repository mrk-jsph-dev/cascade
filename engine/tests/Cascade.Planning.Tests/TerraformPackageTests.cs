using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Cascade.Catalog;
using Cascade.Planning.Package;

namespace Cascade.Planning.Tests;

/// <summary>
/// The optional Terraform files: when they are offered, what they contain and what they say is missing.
/// engine/scripts/verify-terraform.sh checks the same designs with Terraform and OpenTofu.
/// </summary>
public sealed class TerraformPackageTests
{
    private static readonly PlanOptions Terraform = new() { IncludeTerraform = true };
    private static readonly PlanOptions All = new() { IncludeInfrastructure = true, IncludePipeline = true, IncludeTerraform = true };

    private static JsonObject Delivery(JsonObject json) => json["design"]!["delivery"]!.AsObject();

    private static JsonObject Service(JsonObject json, string id) => Delivery(json)["services"]!.AsArray().First(s => (string?)s!["id"] == id)!.AsObject();

    private static JsonObject Node(JsonObject json, string id) => json["nodes"]!.AsArray().First(n => (string?)n!["id"] == id)!.AsObject();

    private static JsonObject Decision(string status) => status == "delegated"
        ? new JsonObject { ["status"] = status }
        : new JsonObject { ["status"] = status, ["source"] = "user" };

    private static ReferenceArtifact Row(CascadeDocument document) => PlanPackageBuilder.Build(document, Terraform).Readiness.Artifacts[2];

    private static string Text(PlanPackage package, string file) => package.Files.Single(f => f.Path == file).Content;

    private static string Text(CascadeDocument document, string file) => Text(PlanPackageBuilder.Build(document, Terraform), "reference/" + file);

    [Theory]
    [InlineData("terraform-aws")]
    [InlineData("terraform-gcp")]
    [InlineData("terraform-azure")]
    public void The_files_are_opt_in_and_say_what_they_are(string name)
    {
        PlanPackage plain = PlanPackageBuilder.Build(Fixtures.Load(name));
        PlanPackage package = PlanPackageBuilder.Build(Fixtures.Load(name), Terraform);

        Assert.False(plain.Readiness.Artifacts[2].Included);
        Assert.DoesNotContain(plain.Files, f => f.Path.StartsWith("reference/", StringComparison.Ordinal));
        Assert.True(package.Readiness.Artifacts[2].Included);
        Assert.Equal("Infrastructure files (Terraform)", package.Readiness.Artifacts[2].Label);
        Assert.Equal(
            ["reference/README.md", "reference/terraform/terraform.tf", "reference/terraform/providers.tf", "reference/terraform/variables.tf", "reference/terraform/main.tf", "reference/terraform/outputs.tf", "reference/terraform/terraform.tfvars.example"],
            package.Files.Where(f => f.Path.StartsWith("reference/", StringComparison.Ordinal)).Select(f => f.Path));
        Assert.Contains("have never been deployed", Text(package, "reference/terraform/terraform.tf"), StringComparison.Ordinal);
        Assert.Contains("| Example deployment files | Infrastructure files (Terraform) |", Text(package, "README.md"), StringComparison.Ordinal);
    }

    // Pinned like the other references; plan-package.spec.ts compares the browser archive with the CLI's.
    [Theory]
    [InlineData("terraform-aws", "be0d37c312d15d6891c1bc9d9af0a72c75b05b7b68ebe0eb20b5dcbada785730")]
    [InlineData("terraform-gcp", "9fc0e8edf085c7b320c1c7a6d4c8d93a1bf2a1e48ca22fdc0d3dd501a746c5fa")]
    [InlineData("terraform-azure", "8db96a827db1f1631c419358d4e762d1e0813ff9e353f7bf0083a4b240de7a87")]
    [InlineData("terraform-names-aws", "38e6ae28899f90103782812d394583a7b4327f200bd4f4fa0727fe5e65535d45")]
    [InlineData("terraform-names-gcp", "50df15da0f4c9fd1627cb42a72da721816ffb679f6748abaeea3f5f0bba9e14b")]
    [InlineData("terraform-names-azure", "0740307649c57f65eb3c2f129a25be9146700ba0aa6ebefedec9dce336b1935e")]
    [InlineData("aws-services", "ce07cfdc8e92c4e8447717c00ec93a20f02e2241ab9c15a02d75eac402de37f1")]
    [InlineData("gcp-services", "fddff3f02705e2ab4e5f694213e1e2a02d15ccbe72c272a486c1aec0fc60329b")]
    [InlineData("cloud-azure", "b9e9fbc596127e42f22d0fee55585911d9a7b4873a73d8f637b394a937e72d5b")]
    public void The_archive_with_terraform_files_matches_its_golden_hash(string name, string expected)
    {
        byte[] archive = PlanPackageBuilder.CreateArchive(PlanPackageBuilder.Build(Fixtures.Load(name), All));
        Assert.Equal(expected, Convert.ToHexStringLower(System.Security.Cryptography.SHA256.HashData(archive)));
    }

    [Theory]
    [InlineData("terraform-aws", "aws_ecs_service aws_lb aws_ecs_express_gateway_service aws_db_instance aws_elasticache_replication_group aws_s3_bucket aws_sqs_queue")]
    [InlineData("terraform-gcp", "google_cloud_run_v2_service google_cloud_run_v2_worker_pool google_sql_database_instance google_memorystore_instance google_storage_bucket google_pubsub_topic google_pubsub_subscription")]
    [InlineData("terraform-azure", "azurerm_container_app azurerm_postgresql_flexible_server azurerm_mssql_database azurerm_managed_redis azurerm_storage_account azurerm_servicebus_queue azurerm_servicebus_subscription")]
    public void Every_core_service_becomes_a_resource(string name, string types)
    {
        string main = Text(Fixtures.Load(name), "terraform/main.tf");
        Assert.All(types.Split(' '), type => Assert.Contains($"resource \"{type}\"", main, StringComparison.Ordinal));
    }

    [Theory]
    [InlineData("terraform-aws")]
    [InlineData("terraform-gcp")]
    [InlineData("terraform-azure")]
    [InlineData("terraform-names-aws")]
    [InlineData("terraform-names-gcp")]
    [InlineData("terraform-names-azure")]
    public void Every_reference_is_declared_once_and_only_password_versions_have_a_default(string name)
    {
        CascadeDocument document = Fixtures.Load(name);
        string main = Text(document, "terraform/main.tf") + Text(document, "terraform/providers.tf") + Text(document, "terraform/outputs.tf");
        string variables = Text(document, "terraform/variables.tf");

        string[] resources = [.. Regex.Matches(main, "^(?:resource|data) \"([a-z0-9_]+)\" \"([a-z0-9_]+)\"", RegexOptions.Multiline).Select(m => m.Value)];
        Assert.Equal(resources.Length, resources.Distinct(StringComparer.Ordinal).Count());
        string[] declared = [.. Regex.Matches(variables, "^variable \"([a-z0-9_]+)\"", RegexOptions.Multiline).Select(m => m.Groups[1].Value)];
        Assert.Equal(declared.Length, declared.Distinct(StringComparer.Ordinal).Count());
        Assert.Equal(declared.Order(StringComparer.Ordinal), Regex.Matches(main, @"\bvar\.([a-z0-9_]+)").Select(m => m.Groups[1].Value).Distinct().Order(StringComparer.Ordinal));
        foreach (string block in variables.Split("\nvariable ").Where(b => b.Contains("  default ", StringComparison.Ordinal)))
        {
            Assert.Matches("^\"[a-z0-9_]+_(password|token)_version\"", block);
        }

        // Every value without a default is offered as null, except the passwords, which are ephemeral.
        string example = Text(document, "terraform/terraform.tfvars.example");
        string[] secrets = [.. variables.Split("\n\n").Select(b => b.TrimStart()).Where(b => b.Contains("ephemeral", StringComparison.Ordinal)).Select(b => b.Split('"')[1])];
        Assert.NotEmpty(secrets);
        Assert.All(secrets, s => Assert.DoesNotMatch($@"(?m)^{s} ", example));
        Assert.Equal(declared.Length - secrets.Length, Regex.Count(example, "^[a-z]", RegexOptions.Multiline));
    }

    [Theory]
    [InlineData("terraform-aws", "auth_token_wo")]
    [InlineData("terraform-gcp", "password_wo")]
    [InlineData("terraform-azure", "administrator_password_wo")]
    public void Passwords_go_only_to_write_only_arguments(string name, string argument)
    {
        CascadeDocument document = Fixtures.Load(name);
        string main = Text(document, "terraform/main.tf");
        Assert.Contains(argument, main, StringComparison.Ordinal);
        foreach (Match use in Regex.Matches(main, @"^\s*([a-z_]+)\s*= var\.[a-z0-9_]+_(?:password|auth_token)$", RegexOptions.Multiline))
        {
            Assert.EndsWith("_wo", use.Groups[1].Value, StringComparison.Ordinal);
        }

        Assert.Contains("ephemeral   = true", Text(document, "terraform/variables.tf"), StringComparison.Ordinal);
        Assert.Contains("`TF_VAR_", Text(document, "README.md"), StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("target", "Confirm the deployment target in Cloud design.")]
    [InlineData("hosting", "Confirm hosting for Notification API.")]
    [InlineData("ingress", "Choose ingress for Notification API.")]
    [InlineData("misfit", "Choose hosting that fits Notifications DB.")]
    public void The_files_wait_for_settings_they_need(string change, string reason)
    {
        ReferenceArtifact row = Row(Fixtures.Mutate("terraform-aws", json =>
        {
            switch (change)
            {
                case "target":
                    Delivery(json)["targetDecision"] = new JsonObject { ["status"] = "proposed", ["source"] = "recommendation" };
                    break;
                case "hosting":
                    Service(json, "n-api")["decision"] = new JsonObject { ["status"] = "proposed", ["source"] = "recommendation" };
                    break;
                case "ingress":
                    Service(json, "n-api").Remove("ingress");
                    break;
                case "misfit":
                    Service(json, "n-api-db")["mappingId"] = "amazon-s3";
                    break;
            }
        }));

        Assert.Equal(ArtifactStatus.NeedsConfiguration, row.Status);
        Assert.Equal(reason, row.Reason);
        Assert.False(row.Included);
    }

    [Fact]
    public void A_design_with_nothing_the_files_cover_says_what_they_do_cover()
    {
        ReferenceArtifact row = Row(Fixtures.Mutate("aws-services", json =>
        {
            foreach (JsonNode? service in Delivery(json)["services"]!.AsArray().ToArray())
            {
                if ((string?)service!["id"] is not ("n-web" or "n-function"))
                {
                    Delivery(json)["services"]!.AsArray().Remove(service);
                }
            }
        }));

        Assert.Equal(ArtifactStatus.Unsupported, row.Status);
        Assert.Equal("The Terraform files cover containers, PostgreSQL, SQL Server, Valkey or Redis caches, object storage and messaging, not AWS Amplify (Web App) and AWS Lambda (Report Function).", row.Reason);
    }

    [Fact]
    public void A_design_with_only_amazon_mq_gives_the_reason()
    {
        ReferenceArtifact row = Row(Fixtures.Mutate("aws-services", json =>
        {
            JsonArray services = Delivery(json)["services"]!.AsArray();
            foreach (JsonNode? service in services.Where(s => (string?)s!["id"] != "n-broker").ToArray())
            {
                services.Remove(service);
            }
        }));

        Assert.Equal(ArtifactStatus.Unsupported, row.Status);
        Assert.Equal("The Terraform files can describe nothing in this design. Message Broker on Amazon MQ: the Terraform provider for AWS would keep its password as plain text in the state file.", row.Reason);
    }

    [Theory]
    [InlineData("aws-services", "- Services the files do not cover: ")]
    [InlineData("aws-services", "AWS Lambda (Report Function)")]
    [InlineData("aws-services", "- Message Broker on Amazon MQ: the Terraform provider for AWS would keep its password as plain text in the state file.")]
    [InlineData("gcp-services", "Cloud Run (Support Tools)")]
    [InlineData("terraform-aws", "- Topic notifications.sent of Message Broker: Amazon SQS has queues only.")]
    [InlineData("terraform-aws", "- Up to 5 copies of Notification API: ")]
    [InlineData("terraform-aws", "- Delivery limit of notifications.audit (3): ")]
    [InlineData("terraform-gcp", "- Delivery limit of notifications.audit (3), and its dead-letter topic: Pub/Sub accepts 5 to 100 attempts.")]
    [InlineData("topics", "- Hosting left to the coding agent: Order Cache.")]
    [InlineData("cloud-azure", "- The connections between cloud services.")]
    [InlineData("cloud-azure", "- What differs per environment. ")]
    [InlineData("cloud-azure", "- Cloud services that run no component of the design: ")]
    public void The_readme_lists_what_the_files_leave_out(string name, string expected)
    {
        string readme = Text(Fixtures.Load(name), "README.md");
        Assert.Contains(expected, readme[readme.IndexOf("### In the design, but not in the files", StringComparison.Ordinal)..], StringComparison.Ordinal);
    }

    [Fact]
    public void The_readme_does_not_ask_for_a_service_for_a_mobile_app() =>
        Assert.DoesNotContain("Mobile App", Text(Fixtures.Load("aws-services"), "README.md"), StringComparison.Ordinal);

    [Theory]
    [InlineData("terraform-aws", "n-status", "Status page: ECS Express Mode always has an HTTP address, and the design gives it none.")]
    [InlineData("terraform-gcp", "n-status", "Status page: a Cloud Run service always has an HTTP address, and the design gives it none.")]
    public void A_service_that_always_has_an_address_is_left_out_when_the_design_wants_none(string name, string id, string expected)
    {
        CascadeDocument document = Fixtures.Mutate(name, json => Service(json, id)["ingress"] = "none");
        Assert.Contains(expected, Text(document, "README.md"), StringComparison.Ordinal);
        Assert.DoesNotMatch("(express_gateway_service|cloud_run_v2_service)\" \"status_page\"", Text(document, "terraform/main.tf"));
    }

    [Theory]
    [InlineData("external", "public_subnet_ids", "0.0.0.0/0")]
    [InlineData("internal", "private_subnet_ids", "data.aws_vpc.this.cidr_block")]
    public void On_aws_the_load_balancer_is_as_reachable_as_the_design_says(string ingress, string subnets, string source)
    {
        string main = Text(Fixtures.Mutate("terraform-aws", json => Service(json, "n-gateway")["ingress"] = ingress), "terraform/main.tf");
        string balancer = main[main.IndexOf("resource \"aws_lb\" \"api_gateway\"", StringComparison.Ordinal)..];
        Assert.Contains($"= var.{subnets}", balancer[..balancer.IndexOf("\n}", StringComparison.Ordinal)], StringComparison.Ordinal);
        string rule = main[main.IndexOf("resource \"aws_vpc_security_group_ingress_rule\" \"api_gateway_load_balancer\"", StringComparison.Ordinal)..];
        Assert.Contains(source, rule[..rule.IndexOf("\n}", StringComparison.Ordinal)], StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("terraform-names-aws", "aws_lb", "name", 32)]
    [InlineData("terraform-names-aws", "aws_elasticache_replication_group", "replication_group_id", 40)]
    [InlineData("terraform-names-gcp", "google_cloud_run_v2_service", "name", 49)]
    [InlineData("terraform-names-gcp", "google_service_account", "account_id", 30)]
    [InlineData("terraform-names-azure", "azurerm_container_app", "name", 32)]
    public void Names_fit_the_limit_with_the_longest_prefix_and_stay_distinct(string name, string type, string argument, int limit)
    {
        string main = Text(Fixtures.Load(name), "terraform/main.tf");
        string[] names = [.. Regex.Matches(main, $"resource \"{type}\" \"[a-z0-9_]+\" {{\\n(?:  .*\\n)*?  {argument} += \"(.*)\"").Select(m => m.Groups[1].Value.Replace("${var.name_prefix}", "abcdefghijkl", StringComparison.Ordinal))];
        Assert.NotEmpty(names);
        Assert.All(names, n => Assert.InRange(n.Length, 6, limit));
        Assert.Equal(names.Length, names.Distinct(StringComparer.Ordinal).Count());
    }

    [Theory]
    [InlineData("terraform-names-aws")]
    [InlineData("terraform-names-gcp")]
    [InlineData("terraform-names-azure")]
    public void Designer_text_never_becomes_terraform(string name)
    {
        PlanPackage package = PlanPackageBuilder.Build(Fixtures.Load(name), Terraform);
        foreach (PlanFile file in package.Files.Where(f => f.Path.StartsWith("reference/terraform/", StringComparison.Ordinal)))
        {
            foreach (string line in file.Content.Split('\n').Where(l => !l.TrimStart().StartsWith('#')))
            {
                Assert.DoesNotMatch(@"(?<!\$)\$\{(?:file|path)", line);
                Assert.DoesNotMatch("(?<!%)%{", line);
            }
        }

        Assert.Contains(@"\`rm -rf\`", Text(Fixtures.Mutate(name, json => Service(json, "n-files")["decision"] = Decision("delegated")), "README.md"), StringComparison.Ordinal);
    }

    // A document given to the CLI is not checked against the schema, so a slug or channel name can hold anything.
    [Theory]
    [InlineData("terraform-aws")]
    [InlineData("terraform-gcp")]
    [InlineData("terraform-azure")]
    public void Slugs_and_channel_names_never_become_terraform(string name)
    {
        const string Hostile = "a\"${file(\"/etc/hosts\")}\nb";
        CascadeDocument document = Fixtures.Mutate(name, json =>
        {
            int n = 0;
            foreach (JsonNode? node in json["nodes"]!.AsArray())
            {
                node!["slug"] = Hostile + n++;
                foreach (JsonNode? channel in node["spec"]?["channels"]?.AsArray() ?? [])
                {
                    channel!["name"] = Hostile + n++;
                }
            }
        });
        string main = Text(document, "terraform/main.tf");
        Assert.Contains("$${", main, StringComparison.Ordinal);
        Assert.DoesNotMatch(@"(?<!\$)\$\{file", main);
        Assert.DoesNotMatch("(?m)^b[0-9]", main);
        Assert.DoesNotMatch("a\"\\$", main);
        Assert.All(Regex.Matches(main, "^(?:resource|data) .*$", RegexOptions.Multiline), m => Assert.Matches("^(resource|data) \"[a-z0-9_]+\" \"[a-z][a-z0-9_]*\" (\\{|\\{\\})$", m.Value));
    }

    [Theory]
    [InlineData("", "x_")]
    [InlineData("2fa", "x_2fa")]
    [InlineData("orders-api.v2", "orders_api_v2")]
    [InlineData("a b\"é", "a_b__")]
    public void Every_slug_gives_a_valid_identifier(string slug, string expected) =>
        Assert.Equal(expected, Cascade.Planning.References.HclText.Identifier(slug));

    [Theory]
    [InlineData("n-gateway", "task-execution")]
    [InlineData("n-status", "express-infrastructure")]
    [InlineData("n-gateway", "express-infrastructure")]
    [InlineData("n-status", "task-execution")]
    public void Every_resource_the_files_refer_to_exists_when_a_component_is_named_like_a_role(string id, string slug)
    {
        string main = Text(Fixtures.Mutate("terraform-aws", json => Node(json, id)["slug"] = slug), "terraform/main.tf");
        string[] declared = [.. Regex.Matches(main, "^resource \"([a-z0-9_]+)\" \"([a-z0-9_]+)\"", RegexOptions.Multiline).Select(m => $"{m.Groups[1].Value}.{m.Groups[2].Value}")];
        Assert.Equal(declared.Length, declared.Distinct(StringComparer.Ordinal).Count());
        Assert.All(Regex.Matches(main, @"(?<![a-z0-9_.])aws_[a-z0-9_]+\.[a-z0-9_]+").Select(m => m.Value).Distinct(), use => Assert.Contains(use, declared));
    }

    [Fact]
    public void A_topic_nothing_consumes_gets_no_dead_letter_topic_and_the_readme_says_so()
    {
        CascadeDocument document = Fixtures.Mutate("terraform-gcp", json =>
        {
            JsonArray edges = json["edges"]!.AsArray();
            foreach (JsonNode? edge in edges.Where(e => (string?)e!["source"]!["channelId"] == "ch-sent").ToArray())
            {
                edges.Remove(edge);
            }
        });
        Assert.DoesNotContain("notifications_sent_dead_letter", Text(document, "terraform/main.tf"), StringComparison.Ordinal);
        Assert.Contains("notifications_sent_dead_letter", Text(Fixtures.Load("terraform-gcp"), "terraform/main.tf"), StringComparison.Ordinal);
        Assert.Contains("- Delivery limit of notifications.sent (5), and its dead-letter topic: both belong to a subscription, and nothing in the design consumes the topic.", Text(document, "README.md"), StringComparison.Ordinal);
    }

    [Fact]
    public void Line_breaks_in_a_name_stay_inside_one_comment_and_one_string()
    {
        CascadeDocument document = Fixtures.Mutate("terraform-gcp", json => Node(json, "n-api")["name"] = "API\nresource \"x\" \"y\" {}\u2028locals {}\r\nend");
        string all = Text(document, "terraform/main.tf") + Text(document, "terraform/variables.tf");
        Assert.DoesNotContain("\nresource \"x\"", all, StringComparison.Ordinal);
        Assert.DoesNotContain('\u2028', all);
        Assert.DoesNotContain('\r', all);
    }

    [Fact]
    public void With_bicep_and_a_workflow_the_readme_says_to_use_one_and_that_the_workflow_runs_neither_for_terraform()
    {
        string readme = Text(PlanPackageBuilder.Build(Fixtures.Load("delivery"), All), "reference/README.md");
        Assert.Contains("Use either these files or the Bicep template, not both.", readme, StringComparison.Ordinal);
        Assert.Contains("The workflow does not run Terraform.", readme, StringComparison.Ordinal);
        Assert.Contains("for example with Bicep CLI 0.49.2 and actionlint 1.7.12, and Terraform 1.17.3 or OpenTofu 1.13.13:", readme, StringComparison.Ordinal);

        string alone = Text(Fixtures.Load("terraform-aws"), "README.md");
        Assert.DoesNotContain("Bicep", alone, StringComparison.Ordinal);
        Assert.DoesNotContain("workflow", alone, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("Infrastructure files for AWS", alone, StringComparison.Ordinal);
    }

    [Fact]
    public void Components_that_share_a_service_are_left_out_and_the_rest_is_written()
    {
        CascadeDocument document = Fixtures.Mutate("terraform-azure", json =>
        {
            Service(json, "n-api")["nodeIds"] = new JsonArray("n-api", "n-status");
            Delivery(json)["services"]!.AsArray().Remove(Service(json, "n-status"));
        });
        Assert.Contains("Components that share one service, which the files do not describe: Notification API, Status page.", Text(document, "README.md"), StringComparison.Ordinal);
        Assert.Contains("\"azurerm_container_app\" \"api_gateway\"", Text(document, "terraform/main.tf"), StringComparison.Ordinal);
        Assert.DoesNotContain("notification_api", Text(document, "terraform/main.tf"), StringComparison.Ordinal);
    }

    [Fact]
    public void Covered_services_exist_in_the_catalog()
    {
        string[] known = [.. CatalogSet.Embedded.Providers.Targets.SelectMany(t => t.Services ?? []).Select(s => s.Id)];
        Assert.All(Cascade.Planning.References.QualifiedTerraform.MappingIds, id => Assert.Contains(id, known));
        Assert.Equal(23, Cascade.Planning.References.QualifiedTerraform.MappingIds.Count());
    }
}
