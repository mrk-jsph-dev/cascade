using System.Text.Json.Nodes;
using Cascade.Planning.Package;

namespace Cascade.Planning.Tests;

/// <summary>Deployment and pipeline documents, delivery rules and the optional reference artifacts.</summary>
public sealed class DeliveryPackageTests
{
    private static readonly PlanOptions Both = new() { IncludeInfrastructure = true, IncludePipeline = true };

    [Fact]
    public void A_complete_delivery_design_makes_every_reference_available_but_includes_only_what_is_asked_for()
    {
        PlanPackage plain = PlanPackageBuilder.Build(Fixtures.Load("delivery"));
        PlanPackage full = PlanPackageBuilder.Build(Fixtures.Load("delivery"), Both);

        Assert.All(plain.Readiness.Artifacts, a =>
        {
            Assert.Equal(ArtifactStatus.NeedsExternalValidation, a.Status);
            Assert.False(a.Included);
        });
        Assert.Equal(["infrastructure", "pipeline"], full.Readiness.Artifacts.Where(a => a.Included).Select(a => a.Id));
        Assert.DoesNotContain(plain.Files, f => f.Path.StartsWith("reference/", StringComparison.Ordinal));
        Assert.Equal(
            ["reference/README.md", "reference/infra/main.bicep", "reference/infra/main.bicepparam", "reference/github-workflows/delivery.yml"],
            full.Files.Where(f => f.Path.StartsWith("reference/", StringComparison.Ordinal)).Select(f => f.Path));
        Assert.Contains("deployment.md", plain.Files.Select(f => f.Path));
        Assert.Contains("pipeline.md", plain.Files.Select(f => f.Path));
    }

    [Fact]
    public void Each_reference_can_be_requested_alone()
    {
        string[] infrastructure = [.. PlanPackageBuilder.Build(Fixtures.Load("delivery"), new PlanOptions { IncludeInfrastructure = true }).Files.Select(f => f.Path).Where(p => p.StartsWith("reference/", StringComparison.Ordinal))];
        string[] pipeline = [.. PlanPackageBuilder.Build(Fixtures.Load("delivery"), new PlanOptions { IncludePipeline = true }).Files.Select(f => f.Path).Where(p => p.StartsWith("reference/", StringComparison.Ordinal))];

        Assert.Equal(["reference/README.md", "reference/infra/main.bicep", "reference/infra/main.bicepparam"], infrastructure);
        Assert.Equal(["reference/README.md", "reference/github-workflows/delivery.yml"], pipeline);
    }

    [Theory]
    [InlineData("simple-ready")]
    [InlineData("complex")]
    public void Designs_without_delivery_intent_get_no_delivery_documents(string name)
    {
        PlanPackage package = PlanPackageBuilder.Build(Fixtures.Load(name), Both);

        Assert.DoesNotContain(package.Files, f => f.Path is "deployment.md" or "pipeline.md" || f.Path.StartsWith("reference/", StringComparison.Ordinal));
        Assert.All(package.Readiness.Artifacts, a => Assert.False(a.Included));
    }

    [Fact]
    public void A_service_outside_the_qualified_set_makes_the_template_unsupported_and_says_which()
    {
        CascadeDocument document = Fixtures.Mutate("delivery-open", json =>
            json["design"]!["delivery"]!["targetDecision"] = new JsonObject { ["status"] = "confirmed", ["source"] = "user" });
        PlanPackage package = PlanPackageBuilder.Build(document, Both);
        ReferenceArtifact infrastructure = package.Readiness.Artifacts[0];
        ReferenceArtifact pipeline = package.Readiness.Artifacts[1];

        Assert.Equal(ArtifactStatus.Unsupported, infrastructure.Status);
        Assert.Contains("Azure Managed Redis (Order Cache)", infrastructure.Reason, StringComparison.Ordinal);
        Assert.Equal(ArtifactStatus.NeedsConfiguration, pipeline.Status);
        Assert.Equal("Choose GitHub Actions as the pipeline platform in the project's details.", pipeline.Reason);
        Assert.DoesNotContain(package.Files, f => f.Path.StartsWith("reference/", StringComparison.Ordinal));
    }

    [Theory]
    [InlineData("target-proposed", "Confirm the main cloud in the project's details.")]
    [InlineData("hosting-proposed", "Confirm hosting for Notification API.")]
    [InlineData("no-ingress", "Choose ingress for Notification API.")]
    [InlineData("misfit", "Choose hosting that fits Notifications DB.")]
    public void The_template_waits_for_settings_it_needs(string change, string reason)
    {
        CascadeDocument document = Fixtures.Mutate("delivery", json =>
        {
            JsonObject delivery = json["design"]!["delivery"]!.AsObject();
            JsonArray resources = delivery["services"]!.AsArray();
            switch (change)
            {
                case "target-proposed":
                    delivery["targetDecision"] = new JsonObject { ["status"] = "proposed", ["source"] = "recommendation" };
                    break;
                case "hosting-proposed":
                    resources[1]!["decision"] = new JsonObject { ["status"] = "proposed", ["source"] = "recommendation" };
                    break;
                case "no-ingress":
                    resources[1]!.AsObject().Remove("ingress");
                    break;
                case "misfit":
                    resources[4]!["mappingId"] = "azure-container-apps";
                    break;
            }
        });

        ReferenceArtifact infrastructure = PlanPackageBuilder.Build(document, Both).Readiness.Artifacts[0];
        Assert.Equal(ArtifactStatus.NeedsConfiguration, infrastructure.Status);
        Assert.Equal(reason, infrastructure.Reason);
    }

    [Theory]
    [InlineData("no-environment", "Choose an environment for Deploy to Development.")]
    [InlineData("empty-stage", "Add steps to Scan.")]
    [InlineData("deploy-before-login", "In Deploy to Development, add Sign in to Azure (OIDC) before Deploy infrastructure (Bicep).")]
    public void The_workflow_waits_for_settings_it_needs(string change, string reason)
    {
        CascadeDocument document = Fixtures.Mutate("delivery", json =>
        {
            JsonArray stages = json["design"]!["delivery"]!["pipeline"]!["stages"]!.AsArray();
            switch (change)
            {
                case "no-environment":
                    stages[3]!.AsObject().Remove("environmentId");
                    break;
                case "empty-stage":
                    stages[2]!["steps"] = new JsonArray();
                    break;
                case "deploy-before-login":
                    JsonArray steps = stages[3]!["steps"]!.AsArray();
                    JsonNode login = steps[1]!;
                    steps.RemoveAt(1);
                    steps.Add(login);
                    break;
            }
        });

        ReferenceArtifact pipeline = PlanPackageBuilder.Build(document, Both).Readiness.Artifacts[1];
        Assert.Equal(ArtifactStatus.NeedsConfiguration, pipeline.Status);
        Assert.Equal(reason, pipeline.Reason);
    }

    [Fact]
    public void The_template_uses_parameters_for_every_value_cascade_cannot_know()
    {
        string bicep = File(Both, "reference/infra/main.bicep");
        string parameters = File(Both, "reference/infra/main.bicepparam");

        // Images, ports, SKUs, versions, storage and credentials have no defaults.
        foreach (string name in new[] { "apiGatewayImage", "apiGatewayTargetPort", "notificationsDbSkuName", "notificationsDbVersion", "notificationsDbStorageSizeGB", "messageBrokerSku" })
        {
            Assert.Contains($"param {name} ", bicep, StringComparison.Ordinal);
            Assert.DoesNotMatch($@"param {name} \w+ =", bicep);
        }

        Assert.Contains("@secure()\n@description('Administrator password of Notifications DB.')\nparam notificationsDbAdministratorPassword string", bicep, StringComparison.Ordinal);
        Assert.Contains("param notificationsDbAdministratorPassword = readEnvironmentVariable('NOTIFICATIONS_DB_ADMINISTRATOR_PASSWORD')", parameters, StringComparison.Ordinal);
        Assert.Contains("param apiGatewayTargetPort = int(readEnvironmentVariable('API_GATEWAY_TARGET_PORT'))", parameters, StringComparison.Ordinal);

        // The worker has no ingress, so no port; replica bounds and the channel's delivery limit carry over.
        Assert.DoesNotContain("deliveryWorkerTargetPort", bicep, StringComparison.Ordinal);
        Assert.Contains("minReplicas: 0\n        maxReplicas: 10", bicep, StringComparison.Ordinal);
        Assert.Contains("name: 'notifications.requested'\n  properties: {\n    maxDeliveryCount: 8", bicep, StringComparison.Ordinal);
        Assert.Contains("@allowed(['Basic', 'Standard', 'Premium'])\nparam messageBrokerSku string", bicep, StringComparison.Ordinal);
    }

    [Fact]
    public void The_workflow_pins_actions_scopes_tokens_and_passes_template_parameters_from_variables_and_secrets()
    {
        string yaml = File(Both, "reference/github-workflows/delivery.yml");

        Assert.Contains("on:\n  workflow_dispatch:\npermissions:\n  contents: read\n", yaml, StringComparison.Ordinal);
        Assert.Contains("  deploy-to-production:\n    name: \"Deploy to Production\"\n    needs: [deploy-to-development]\n    runs-on: ubuntu-latest\n    environment: \"Production\"\n    permissions:\n      contents: read\n      id-token: write\n", yaml, StringComparison.Ordinal);
        Assert.Contains("  test:\n    name: \"Test\"\n    needs: [build]\n    runs-on: ubuntu-latest\n    steps:\n", yaml, StringComparison.Ordinal);
        Assert.Contains("uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1", yaml, StringComparison.Ordinal);
        Assert.Contains("NOTIFICATIONS_DB_ADMINISTRATOR_PASSWORD: ${{ secrets.NOTIFICATIONS_DB_ADMINISTRATOR_PASSWORD }}", yaml, StringComparison.Ordinal);
        Assert.Contains("API_GATEWAY_IMAGE: ${{ vars.API_GATEWAY_IMAGE }}", yaml, StringComparison.Ordinal);
        Assert.Contains("        # Custom command from the design, not verified.\n        run: \"az containerapp revision list --name \\\"$APP_NAME\\\" --resource-group \\\"$RESOURCE_GROUP\\\" --output table\"\n", yaml, StringComparison.Ordinal);
    }

    [Fact]
    public void Free_text_cannot_break_out_of_bicep_strings_or_yaml_scalars()
    {
        const string hostile = "Evil' }\nresource x ${bad} \"quote\" # end";
        CascadeDocument document = Fixtures.Mutate("delivery", json =>
        {
            json["name"] = "Evil' ${x} \"q\"";
            json["nodes"]![2]!["name"] = "API ' ${x}";
            json["design"]!["delivery"]!["pipeline"]!["stages"]![0]!["name"] = "Build \" # x: y";
        });

        PlanPackage package = PlanPackageBuilder.Build(document, Both);
        string bicep = package.Files.Single(f => f.Path == "reference/infra/main.bicep").Content;
        string yaml = package.Files.Single(f => f.Path == "reference/github-workflows/delivery.yml").Content;
        Assert.Contains(@"@description('Container image of API \' \${x}, including its registry and tag.')", bicep, StringComparison.Ordinal);
        Assert.Contains("name: \"Build \\\" # x: y\"", yaml, StringComparison.Ordinal);
        Assert.DoesNotContain(hostile, bicep, StringComparison.Ordinal);
    }

    // The app checks slugs and channel names on import; a document given to the command line can hold any text.
    [Fact]
    public void Slugs_and_channel_names_cannot_add_lines_to_the_template()
    {
        const string hostile = "a'\n}\nvar evil = 'x${bad}";
        CascadeDocument document = Fixtures.Mutate("topics", json =>
        {
            foreach (JsonNode? node in json["nodes"]!.AsArray())
            {
                node!["slug"] = $"{node["slug"]}{hostile}";
                foreach (JsonNode? channel in node["spec"]!["channels"]?.AsArray() ?? [])
                {
                    channel!["name"] = $"{channel["name"]}{hostile}";
                }
            }
        });

        string bicep = PlanPackageBuilder.Build(document, Both).Files.Single(f => f.Path == "reference/infra/main.bicep").Content;
        string plain = PlanPackageBuilder.Build(Fixtures.Load("topics"), Both).Files.Single(f => f.Path == "reference/infra/main.bicep").Content;
        Assert.Equal(plain.Split('\n').Length, bicep.Split('\n').Length);
        Assert.DoesNotContain(bicep.Split('\n'), line => line.StartsWith("var ", StringComparison.Ordinal));
        Assert.DoesNotContain(bicep.Split('\n'), line => line.Contains("${bad}", StringComparison.Ordinal) && !line.Contains("\\${bad}", StringComparison.Ordinal));
        Assert.All(
            bicep.Split('\n').Where(line => line.StartsWith("param ", StringComparison.Ordinal) || line.StartsWith("resource ", StringComparison.Ordinal)),
            line => Assert.Matches("^(param|resource) [A-Za-z][A-Za-z0-9]* ", line));
    }

    [Theory]
    [InlineData("\u2028")]
    [InlineData("\u2029")]
    [InlineData("\u0085")]
    [InlineData("\r\n")]
    public void Unicode_line_breaks_in_names_cannot_end_a_reference_comment(string lineBreak)
    {
        CascadeDocument document = Fixtures.Mutate("delivery", json =>
        {
            json["name"] = $"Shop{lineBreak}permissions: write-all";
            json["nodes"]![2]!["name"] = $"API{lineBreak}resource evil";
        });

        PlanPackage package = PlanPackageBuilder.Build(document, Both);
        foreach (string path in new[] { "reference/infra/main.bicep", "reference/github-workflows/delivery.yml" })
        {
            // Inside quoted Bicep and YAML strings a separator is inert; in a comment it would end the line.
            string[] comments = package.Files.Single(f => f.Path == path).Content.Split('\n')
                .Where(line => line.TrimStart().StartsWith('#') || line.TrimStart().StartsWith("//", StringComparison.Ordinal))
                .ToArray();
            Assert.NotEmpty(comments);
            Assert.All(comments, line => Assert.DoesNotContain(line, c => char.IsControl(c) || c is '\u2028' or '\u2029'));
        }

        string yaml = package.Files.Single(f => f.Path == "reference/github-workflows/delivery.yml").Content;
        Assert.StartsWith("# Example workflow for the design \"Shop permissions: write-all\".\n", yaml, StringComparison.Ordinal);
    }

    [Fact]
    public void Delivery_documents_state_decisions_and_unmapped_components()
    {
        PlanPackage package = PlanPackageBuilder.Build(Fixtures.Load("delivery-open"));
        string deployment = package.Files.Single(f => f.Path == "deployment.md").Content;
        string pipeline = package.Files.Single(f => f.Path == "pipeline.md").Content;
        string open = package.Files.Single(f => f.Path == "open-decisions.md").Content;

        Assert.Contains("Target: Azure (Proposed, not confirmed; a suggested default)", deployment, StringComparison.Ordinal);
        Assert.Contains("| Payments DB | Not chosen | Not decided yet | Not set | Not set |", deployment, StringComparison.Ordinal);
        Assert.Contains("The design does not say where these run: Orders DB, Message Broker", deployment, StringComparison.Ordinal);
        Assert.Contains("Platform: Not decided yet", pipeline, StringComparison.Ordinal);
        Assert.Contains("| How is Payments DB hosted? | Not decided yet |", open, StringComparison.Ordinal);
        Assert.Contains("| How is Inventory DB hosted? |", open, StringComparison.Ordinal);
    }

    [Fact]
    public void Delivery_rules_report_cycles_missing_environments_and_unapproved_production_deploys()
    {
        Assert.Equal(["CAS-W009", "CAS-W010"], Codes(Fixtures.Load("delivery-open"), "CAS-W009", "CAS-W010", "CAS-E014"));
        CascadeDocument cycle = Fixtures.Mutate("delivery", json =>
            json["design"]!["delivery"]!["pipeline"]!["stages"]![0]!["dependsOn"] = new JsonArray("st-prod"));
        // Test and Scan both wait for Build, which now waits for the last stage: two loops.
        Assert.Equal(["CAS-E014", "CAS-E014"], Codes(cycle, "CAS-E014"));
        Assert.False(PlanPackageBuilder.Build(cycle).Readiness.Exportable);
        Assert.Empty(Codes(Fixtures.Load("delivery"), "CAS-W009", "CAS-W010", "CAS-E014"));
    }

    [Fact]
    public void The_archive_with_references_is_deterministic()
    {
        byte[] first = PlanPackageBuilder.CreateArchive(PlanPackageBuilder.Build(Fixtures.Load("delivery"), Both));
        byte[] second = PlanPackageBuilder.CreateArchive(PlanPackageBuilder.Build(Fixtures.Load("delivery"), Both));
        Assert.Equal(first, second);
    }

    // Pinned like the plan-only hashes in PlanPackageTests; plan-package.spec.ts compares the browser archive with the CLI's.
    [Theory]
    [InlineData("delivery", "feaf9cb2cf01faaa9036dde6b96c4890e22111aee5043241fec9f77eb0ae6b30")]
    [InlineData("node-services", "df0fbf42200f9ba29383d32e901dbc91a6ffa1b20cd31ae529375e322e5cf58c")]
    [InlineData("python-services", "ab93bc87ced27c7c838e3d500e325fa081753218f8ea71d17e706c3c2b0999ee")]
    [InlineData("java-services", "9ad1656fdbd764798d365d20a7eda5ee38bfb700d25c4dfbca15e45d18aaafbf")]
    [InlineData("shared-steps", "5d5d20633c1c6ac3ed24f612a4b7866462dea9fce7317b859c2a67f8019e62f8")]
    [InlineData("aws-services", "f8bb8fbe9cf8b8a1d4cbaf59f5bea22eb747a3a785ba56cc439f0648eca6bbf1")]
    [InlineData("gcp-services", "ea6f1118f7d83ebbe9a65645da889c93614e5a40c4721786d2835c6772b70aa5")]
    [InlineData("cloud-azure", "f033dcbd49e66f431effe5a4a8de70646de41629a101558956d8211da1d66142")]
    public void The_archive_with_references_matches_its_golden_hash(string name, string expected)
    {
        byte[] archive = PlanPackageBuilder.CreateArchive(PlanPackageBuilder.Build(Fixtures.Load(name), Both));
        Assert.Equal(expected, Convert.ToHexStringLower(System.Security.Cryptography.SHA256.HashData(archive)));
    }

    [Fact]
    public void Template_symbols_stay_unique_when_a_component_is_named_like_a_generated_parameter()
    {
        // The gateway's identifier would be notificationApiImage, which is also the parameter the
        // Notification API's image gets; the later symbol takes a numbered name.
        CascadeDocument document = Fixtures.Mutate("delivery", json => Node(json, "n-gateway")["slug"] = "notification-api-image");
        string main = PlanPackageBuilder.Build(document, Both).Files.Single(f => f.Path.EndsWith("reference/infra/main.bicep", StringComparison.Ordinal)).Content;
        string[] symbols = [.. main.Split('\n')
            .Where(line => line.StartsWith("param ", StringComparison.Ordinal) || line.StartsWith("resource ", StringComparison.Ordinal) || line.StartsWith("output ", StringComparison.Ordinal))
            .Select(line => line.Split(' ')[1])];
        Assert.Equal(symbols.Length, symbols.Distinct(StringComparer.Ordinal).Count());
        Assert.Contains("notificationApiImage2", symbols);
    }

    [Fact]
    public void Service_bus_names_fit_the_50_character_limit_and_premium_asks_for_messaging_units()
    {
        CascadeDocument document = Fixtures.Mutate("delivery", json => Node(json, "n-broker")["slug"] = "message-broker-for-every-order-and-event");
        string main = PlanPackageBuilder.Build(document, Both).Files.Single(f => f.Path.EndsWith("reference/infra/main.bicep", StringComparison.Ordinal)).Content;
        // namePrefix is at most 12 characters, plus the hyphen.
        string name = main.Split('\n').Single(l => l.Contains("-message-broker", StringComparison.Ordinal)).Trim();
        Assert.Equal("name: '${namePrefix}-message-broker-for-every-order-and-ev'", name);
        Assert.True(12 + 1 + "message-broker-for-every-order-and-ev".Length <= 50);
        Assert.Contains("capacity: messageBrokerForEveryOrderAndEventSku == 'Premium' ? messageBrokerForEveryOrderAndEventPremiumCapacity : null", main, StringComparison.Ordinal);
    }

    [Fact]
    public void A_padded_one_letter_broker_name_cannot_collide_with_a_broker_named_like_the_padding()
    {
        // "x" is padded to "x-bus" to meet the 6-character minimum; a second broker whose slug is
        // literally "x-bus" must get a different namespace name, whichever comes first.
        CascadeDocument document = Fixtures.Mutate("delivery", json =>
        {
            JsonObject broker = Node(json, "n-broker");
            JsonObject copy = broker.DeepClone().AsObject();
            broker["slug"] = "x";
            copy["id"] = "n-broker-2";
            copy["slug"] = "x-bus";
            copy["name"] = "Second broker";
            copy["spec"]!["channels"] = new JsonArray();
            json["nodes"]!.AsArray().Add(copy);
            json["design"]!["delivery"]!["services"]!.AsArray().Add(JsonNode.Parse("""
                {"id":"n-broker-2","mappingId":"azure-service-bus","decision":{"status":"confirmed","source":"user"},"nodeIds":["n-broker-2"],"environments":[]}
                """));
        });
        string main = PlanPackageBuilder.Build(document, Both).Files.Single(f => f.Path.EndsWith("reference/infra/main.bicep", StringComparison.Ordinal)).Content;
        string[] names = [.. main.Split('\n').Select(l => l.Trim()).Where(l => l.StartsWith("name: '${namePrefix}-x", StringComparison.Ordinal))];

        Assert.Equal(["name: '${namePrefix}-x-bus'", "name: '${namePrefix}-x-bus-2'"], names);
    }

    [Fact]
    public void A_postgresql_server_with_the_longest_slug_fits_the_63_character_limit()
    {
        // Slugs are at most 40 characters (schema) and namePrefix at most 12, plus the hyphen: 53.
        const string Slug = "payments-ledger-database-for-every-order";
        Assert.Equal(40, Slug.Length);
        CascadeDocument document = Fixtures.Mutate("delivery", json => Node(json, "n-api-db")["slug"] = Slug);
        string main = PlanPackageBuilder.Build(document, Both).Files.Single(f => f.Path.EndsWith("reference/infra/main.bicep", StringComparison.Ordinal)).Content;

        Assert.Contains($"name: '${{namePrefix}}-{Slug}'", main, StringComparison.Ordinal);
        Assert.Contains("@maxLength(12)\nparam namePrefix string", main, StringComparison.Ordinal);
        Assert.True(12 + 1 + Slug.Length <= 63);
    }

    private static JsonObject Node(JsonObject json, string id) =>
        json["nodes"]!.AsArray().Select(n => n!.AsObject()).Single(n => n["id"]!.GetValue<string>() == id);

    private static string File(PlanOptions options, string path) =>
        PlanPackageBuilder.Build(Fixtures.Load("delivery"), options).Files.Single(f => f.Path == path).Content;

    private static string[] Codes(CascadeDocument document, params string[] codes) =>
        [.. ArchitectureValidator.Validate(document).Issues.Select(i => i.Code).Where(codes.Contains)];
}
