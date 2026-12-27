using System.Text.Json.Nodes;

namespace Cascade.Validation.Tests;

public sealed class RuleTests
{
    public static TheoryData<string> Codes()
    {
        var data = new TheoryData<string>();
        foreach (RuleDescriptor rule in RuleCatalog.All)
        {
            data.Add(rule.Code);
        }

        return data;
    }

    [Theory]
    [MemberData(nameof(Codes))]
    public void Each_rule_detects_its_defect(string code)
    {
        Assert.True(Violations.ByCode.TryGetValue(code, out Func<CascadeDocument>? create), $"No violation case for {code}.");

        ValidationReport report = ArchitectureValidator.Validate(create());

        ValidationIssue issue = Assert.Single(report.Issues, i => i.Code == code);
        RuleDescriptor rule = RuleCatalog.All.Single(r => r.Code == code);
        Assert.Equal(rule.Severity, issue.Severity);
        Assert.Equal(rule.Scope, issue.Scope);
        Assert.StartsWith("/", issue.Target.Path, StringComparison.Ordinal);
        Assert.False(string.IsNullOrWhiteSpace(issue.Message));
    }

    [Theory]
    [MemberData(nameof(Codes))]
    public void Issues_that_name_a_component_or_connection_point_at_an_existing_one(string code)
    {
        CascadeDocument document = Violations.ByCode[code]();

        foreach (ValidationIssue issue in ArchitectureValidator.Validate(document).Issues)
        {
            if (issue.Target.NodeId is { } nodeId)
            {
                Assert.Contains(document.Nodes, n => n.Id == nodeId);
            }

            if (issue.Target.EdgeId is { } edgeId)
            {
                Assert.Contains(document.Edges, e => e.Id == edgeId);
            }
        }
    }

    [Fact]
    public void Cloud_references_must_exist()
    {
        CascadeDocument valid = Examples.Ecommerce_(d => AddCloudService(d, "g-cloud", "s-vault"));
        CascadeDocument broken = Examples.Ecommerce_(d => AddCloudService(d, "g-missing", "s-missing"));

        Assert.DoesNotContain(ArchitectureValidator.Validate(valid).Issues, i => i.Code == "CAS-E002");
        Assert.Equal(
            ["/design/delivery/services/0/groupId", "/pages/1/layout/services/0/serviceId"],
            ArchitectureValidator.Validate(broken).Issues.Where(i => i.Code == "CAS-E002").Select(i => i.Target.Path).Order(StringComparer.Ordinal));
    }

    private static void AddCloudService(JsonObject document, string groupId, string placedId)
    {
        document["groups"]!.AsArray().Add(JsonNode.Parse("""{"id":"g-cloud","name":"Network"}"""));
        var service = (JsonObject)JsonNode.Parse("""{"id":"s-vault","mappingId":"azure-key-vault","decision":{"status":"confirmed","source":"user"},"nodeIds":[],"environments":[]}""")!;
        service["groupId"] = groupId;
        document["design"]!["delivery"]!["services"] = new JsonArray(service);
        var page = (JsonObject)JsonNode.Parse("""{"id":"p-cloud","name":"Cloud","kind":"cloud","layout":{"nodes":[],"groups":[],"services":[{"x":0,"y":0}],"viewport":{"x":0,"y":0,"zoom":1}},"annotations":[]}""")!;
        page["layout"]!["services"]![0]!["serviceId"] = placedId;
        document["pages"]!.AsArray().Add(page);
    }

    [Fact]
    public void Faults_cannot_target_a_draft_connection()
    {
        CascadeDocument doc = Examples.Ecommerce_(d =>
        {
            d.Edges().Add(Violations.Draft("e-draft", "n-orders-db", "n-payments"));
            d["simulation"]!["scenarios"]![0]!["faults"]!.AsArray().Add(JsonNode.Parse("""{"type":"partition","id":"f-draft","edgeId":"e-draft","startMs":0,"durationMs":1000}"""));
        });

        ValidationIssue issue = Assert.Single(ArchitectureValidator.Validate(doc).Issues, i => i.Code == "CAS-E105");
        Assert.Equal("e-draft", issue.Target.EdgeId);
        Assert.Contains("draft connections are not simulated", issue.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void Described_components_connect_only_by_uses_and_cannot_fail()
    {
        CascadeDocument doc = Examples.Ecommerce_(d =>
        {
            d["nodes"]!.AsArray().Add(JsonNode.Parse("""{"kind":"webApp","id":"n-web","name":"Web","slug":"web","color":"violet","spec":{},"sim":{}}"""));
            d.Edges().Add(JsonNode.Parse("""{"kind":"uses","id":"e-web","source":{"nodeId":"n-web"},"target":{"nodeId":"n-gateway"},"spec":{"description":"Calls the API"}}"""));
            d.Edges().Add(JsonNode.Parse("""{"kind":"uses","id":"e-bad","source":{"nodeId":"n-orders"},"target":{"nodeId":"n-orders-db"},"spec":{}}"""));
            JsonArray faults = d["simulation"]!["scenarios"]![0]!["faults"]!.AsArray();
            faults.Add(JsonNode.Parse("""{"type":"crash","id":"f-web","nodeId":"n-web","startMs":0,"durationMs":1000}"""));
            faults.Add(JsonNode.Parse("""{"type":"partition","id":"f-uses","edgeId":"e-web","startMs":0,"durationMs":1000}"""));
        });

        ValidationReport report = ArchitectureValidator.Validate(doc);

        Assert.DoesNotContain(report.Issues, i => i.Target.EdgeId == "e-web" && i.Code is "CAS-E003" or "CAS-W005" or "CAS-E013");
        Assert.Contains(report.Issues, i => i.Target.EdgeId == "e-bad" && i.Severity == IssueSeverity.Error);
        Assert.Contains(report.Issues, i => i.Code == "CAS-E105" && i.Target.NodeId == "n-web" && i.Message.Contains("not simulated", StringComparison.Ordinal));
        Assert.Contains(report.Issues, i => i.Code == "CAS-E105" && i.Target.EdgeId == "e-web" && i.Message.Contains("uses relationships are not simulated", StringComparison.Ordinal));
    }

    [Fact]
    public void Draft_connections_are_allowed_between_any_two_different_components()
    {
        CascadeDocument doc = Examples.Ecommerce_(d => d.Edges().Add(Violations.Draft("e-draft", "n-orders-db", "n-shoppers")));

        ValidationReport report = ArchitectureValidator.Validate(doc);

        Assert.DoesNotContain(report.Issues, i => i.Code is "CAS-E003" or "CAS-W005" or "CAS-E013");
        Assert.Contains(report.Issues, i => i.Code == "CAS-I001" && i.Severity == IssueSeverity.Info);
    }

    [Fact]
    public void Every_violation_case_belongs_to_a_catalog_rule()
    {
        Assert.Equal(RuleCatalog.All.Select(r => r.Code).Order(StringComparer.Ordinal), Violations.ByCode.Keys);
    }

    [Fact]
    public void Rule_codes_are_unique_and_encode_their_severity()
    {
        Assert.Equal(RuleCatalog.All.Count, RuleCatalog.All.Select(r => r.Code).Distinct().Count());
        foreach (RuleDescriptor rule in RuleCatalog.All)
        {
            char expected = rule.Scope == RuleScope.Practice ? 'P' : rule.Severity switch
            {
                IssueSeverity.Error => 'E',
                IssueSeverity.Warning => 'W',
                _ => 'I',
            };
            Assert.Equal(expected, rule.Code[4]);
        }
    }

    [Fact]
    public void Every_rule_explains_why_it_matters_in_plain_sentences()
    {
        foreach (RuleDescriptor rule in RuleCatalog.All)
        {
            Assert.False(string.IsNullOrWhiteSpace(rule.Title), rule.Code);
            Assert.EndsWith(".", rule.Rationale, StringComparison.Ordinal);
            Assert.True(rule.Rationale.Length >= 40, $"{rule.Code} rationale is too short to explain anything.");

            // Shown to people who may not write code: no compiler diagnostics or casing jargon.
            Assert.DoesNotMatch(@"\bCS\d{4}\b", rule.Rationale);
            Assert.DoesNotContain("PascalCase", rule.Rationale, StringComparison.Ordinal);
        }
    }

    [Fact]
    public void Practice_rules_offer_fixes_where_the_document_can_change_mechanically()
    {
        string[] withFix = ["CAS-P001", "CAS-P002", "CAS-P003", "CAS-P004", "CAS-P005", "CAS-P006", "CAS-P007", "CAS-P010", "CAS-P011", "CAS-P013"];

        foreach (string code in withFix)
        {
            ValidationIssue issue = ArchitectureValidator.Validate(Violations.ByCode[code]()).Issues.Single(i => i.Code == code);
            Assert.NotNull(issue.Fix);
            Assert.Contains(issue.Fix.Command, typeof(FixCommands).GetFields().Select(f => (string)f.GetRawConstantValue()!));
        }
    }

    [Fact]
    public void Dual_write_fix_targets_the_publish_step()
    {
        ValidationIssue issue = ArchitectureValidator.Validate(Violations.ByCode["CAS-P001"]()).Issues.Single(i => i.Code == "CAS-P001");

        Assert.Equal(FixCommands.SetPublishDelivery, issue.Fix!.Command);
        Assert.Equal(["delivery", "nodeId", "operationId", "stepIndex"], issue.Fix.Arguments.Keys);
        Assert.Equal("n-orders", issue.Fix.Arguments["nodeId"]);
        Assert.Equal("op-place-order", issue.Fix.Arguments["operationId"]);
        Assert.Equal("1", issue.Fix.Arguments["stepIndex"]);
        Assert.Equal("transactional-outbox", issue.Fix.Arguments["delivery"]);
    }

    [Fact]
    public void Call_cycle_message_names_the_cycle()
    {
        ValidationIssue issue = ArchitectureValidator.Validate(Violations.ByCode["CAS-E005"]()).Issues.Single(i => i.Code == "CAS-E005");

        Assert.Contains("Order Service.GetOrder → Inventory Service.CheckStock → Order Service.GetOrder", issue.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void Timeout_inversion_is_reported_against_the_inner_call()
    {
        CascadeDocument document = Examples.Ecommerce_(d =>
        {
            d.Edges().Add(Violations.Http("e-orders-provider", "n-orders", "n-provider", timeoutMs: 5000));
            d.Operation("n-orders", "op-place-order")["steps"]!.AsArray().Add(Violations.CallStep("e-orders-provider", null));
        });

        ValidationIssue issue = Assert.Single(ArchitectureValidator.Validate(document).Issues, i => i.Code == "CAS-P005");

        Assert.Equal("e-orders-provider", issue.Target.EdgeId);
        Assert.Contains("gives up after 3000 ms", issue.Message, StringComparison.Ordinal);
        Assert.Equal("1500", issue.Fix!.Arguments["timeoutMs"]);
    }

    [Fact]
    public void Chains_deeper_than_three_calls_are_reported_once_at_their_entry()
    {
        CascadeDocument document = Examples.Ecommerce_(d =>
        {
            string previousNode = "n-orders";
            string previousOperation = "op-place-order";
            for (int i = 1; i <= 4; i++)
            {
                JsonObject service = d.NodeById("n-inventory").Clone();
                service["id"] = $"n-chain-{i}";
                service["slug"] = $"chain-{i}";
                service["name"] = $"Chain {i}";
                service["spec"]!["operations"] = new JsonArray(Violations.HttpOperation($"op-chain-{i}", $"Step{i}", "GET", "/chain"));
                d.Nodes().Add(service);
                d.Edges().Add(Violations.Http($"e-chain-{i}", previousNode, $"n-chain-{i}"));
                d.Operation(previousNode, previousOperation)["steps"]!.AsArray().Add(Violations.CallStep($"e-chain-{i}", $"op-chain-{i}"));
                previousNode = $"n-chain-{i}";
                previousOperation = $"op-chain-{i}";
            }

            // Only the entry operation retries, so amplification does not also fire.
            for (int i = 1; i <= 4; i++)
            {
                d.NodeById($"n-chain-{i}")["spec"]!["resilience"]!["retry"]!["enabled"] = false;
            }
        });

        ValidationIssue issue = Assert.Single(ArchitectureValidator.Validate(document).Issues, i => i.Code == "CAS-P009");

        Assert.Contains("Order Service.PlaceOrder starts a chain of 4 synchronous calls", issue.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void Practice_score_counts_applicable_rules()
    {
        ValidationReport clean = ArchitectureValidator.Validate(Examples.Load(Examples.Ecommerce));
        ValidationReport failing = ArchitectureValidator.Validate(Violations.ByCode["CAS-P002"]());

        Assert.Equal(clean.Practice.Applicable, clean.Practice.Passed);
        Assert.Equal(13, clean.Practice.Rules.Count);
        Assert.Equal(clean.Practice.Passed - 1, failing.Practice.Passed);
        Assert.Equal(PracticeRuleStatus.Failed, failing.Practice.Rules.Single(r => r.Code == "CAS-P002").Status);
    }

    [Fact]
    public void A_document_without_subjects_marks_rules_not_applicable()
    {
        CascadeDocument empty = Examples.Ecommerce_(d =>
        {
            d["nodes"] = new JsonArray();
            d["edges"] = new JsonArray();
            d["groups"] = new JsonArray();
            d["pages"]![0]!["layout"]!["nodes"] = new JsonArray();
            d["pages"]![0]!["layout"]!["groups"] = new JsonArray();
            d["simulation"]!["scenarios"]![0]!["traffic"] = new JsonArray();
            d["simulation"]!["scenarios"]![1]!["traffic"] = new JsonArray();
            d["simulation"]!["scenarios"]![1]!["faults"] = new JsonArray();
        });

        ValidationReport report = ArchitectureValidator.Validate(empty);

        Assert.Equal(0, report.Practice.Applicable);
        Assert.All(report.Practice.Rules, r => Assert.Equal(PracticeRuleStatus.NotApplicable, r.Status));
    }

    [Fact]
    public void Reports_are_truncated_but_counts_are_complete()
    {
        CascadeDocument document = Examples.Ecommerce_(d =>
        {
            for (int i = 0; i < 600; i++)
            {
                d.Nodes().Add(Violations.Cache($"n-c{i}", $"c{i}", 90_000_000));
            }
        });

        ValidationReport report = ArchitectureValidator.Validate(document);

        Assert.True(report.Truncated);
        Assert.Equal(ArchitectureValidator.MaxIssues, report.Issues.Count);
        Assert.True(report.Counts.Warnings + report.Counts.Errors > ArchitectureValidator.MaxIssues);
    }
}
