using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using Cascade.Planning.Labels;

namespace Cascade.Planning.Tests;

/// <summary>PlanLabels against labels.json, which the web app's label tables are also checked against.</summary>
public sealed class LabelsParityTests
{
    private static readonly JsonSerializerOptions WireNames = new() { Converters = { new JsonStringEnumConverter() } };

    private static readonly JsonObject Labels = JsonNode.Parse(File.ReadAllText(Path.Combine(Fixtures.Root, "labels.json")))!.AsObject();

    // The delivery editor marks the hosting choices the reference template covers from the same list.
    [Fact]
    public void Reference_hosting_matches_the_qualified_mappings()
    {
        string[] expected = Labels["referenceHosting"]!.AsArray().Select(n => n!.GetValue<string>()).Order(StringComparer.Ordinal).ToArray();
        Assert.Equal(expected, References.QualifiedHosting.MappingIds);
    }

    [Fact]
    public void Enum_labels_match_for_every_value()
    {
        Check<CapabilityGroup>("capability", PlanLabels.Capability);
        Check<EngineeringPattern>("pattern", PlanLabels.Pattern);
        Check<QualityDimension>("quality", PlanLabels.Quality);
        Check<ApplicationOrganization>("organization", PlanLabels.Organization);
        Check<ArchitectureStyle>("style", PlanLabels.Style);
        Check<DeliveryTarget>("deliveryTarget", PlanLabels.Target);
        Check<PipelinePlatform>("pipelinePlatform", PlanLabels.Platform);
        Check<EnvironmentKind>("environmentKind", PlanLabels.Environment);
        Check<ApprovalPolicy>("approval", PlanLabels.Approval);
        Check<IngressExposure>("ingress", PlanLabels.Ingress);
        Check<PipelineStageKind>("stageKind", PlanLabels.StageKind);
        Check<PipelineTriggerKind>("trigger", PlanLabels.Trigger);
        Check<StageCondition>("stageCondition", c => PlanLabels.Condition(c));
        Check<PipelineTool>("pipelineTool", PlanLabels.Tool);
    }

    // Exported plans name these steps, so their names stay as they are.
    [Fact]
    public void Step_labels_that_plans_already_use_do_not_change()
    {
        foreach ((string action, JsonNode? label) in Labels["stepAction"]!.AsObject())
        {
            Assert.Equal((string)label!, PlanLabels.StepAction(action));
        }
    }

    [Fact]
    public void A_tool_on_a_step_that_has_none_does_not_show()
    {
        Assert.Equal("Sign in to Azure (OIDC)", PlanLabels.Step(PipelineAction.AzureLogin, PipelineTool.Npm));
    }

    [Fact]
    public void Shared_step_labels_match_for_every_action_and_tool()
    {
        JsonObject expected = Labels["toolStep"]!.AsObject();
        string[] actions = [.. Cascade.Catalog.CatalogSet.Embedded.Pipeline.Practices.Select(p => p.Id).Where(References.PipelineLanguage.NeedsTool)];
        PipelineTool[] tools = Enum.GetValues<PipelineTool>();
        Assert.Equal(actions.Length * tools.Length, expected.Count);
        foreach (string action in actions)
        {
            foreach (PipelineTool tool in tools)
            {
                Assert.Equal((string)expected[$"{action}:{Wire(tool)}"]!, PlanLabels.Step(action, tool));
            }
        }
    }

    [Theory]
    [InlineData("complex")]
    [InlineData("simple-ready")]
    public void Node_and_edge_kind_labels_match(string name)
    {
        JsonObject json = JsonNode.Parse(Fixtures.Text(name))!.AsObject();
        CascadeDocument document = Fixtures.Load(name);
        for (int i = 0; i < document.Nodes.Count; i++)
        {
            string kind = (string)json["nodes"]![i]!["kind"]!;
            Assert.Equal((string)Labels["nodeKind"]![kind]!, PlanLabels.NodeKind(document.Nodes[i]));
        }

        for (int i = 0; i < document.Edges.Count; i++)
        {
            string kind = (string)json["edges"]![i]!["kind"]!;
            Assert.Equal((string)Labels["edgeKind"]![kind]!, PlanLabels.EdgeKind(document.Edges[i]));
        }
    }

    private static void Check<T>(string table, Func<T, string> label)
        where T : struct, Enum
    {
        JsonObject expected = Labels[table]!.AsObject();
        T[] values = Enum.GetValues<T>();
        Assert.Equal(expected.Count, values.Length);
        foreach (T value in values)
        {
            string wire = Wire(value);
            Assert.True(expected.ContainsKey(wire), $"{table}: labels.json has no entry for {wire}");
            Assert.Equal((string)expected[wire]!, label(value));
        }
    }

    private static string Wire<T>(T value)
        where T : struct, Enum => JsonSerializer.Deserialize<string>(JsonSerializer.Serialize(value, WireNames))!;
}
