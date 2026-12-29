using System.Text;
using Cascade.Model.Serialization;

namespace Cascade.Model.Tests;

public sealed class RoundTripTests
{
    public static TheoryData<string> Documents => SharedDocuments.Current();

    [Theory]
    [MemberData(nameof(Documents))]
    public void Shared_documents_round_trip_byte_for_byte(string path)
    {
        string text = SharedDocuments.Read(path);

        CascadeDocument document = CascadeDocumentSerializer.Deserialize(text);

        Assert.Equal(text, CascadeDocumentSerializer.Serialize(document));
    }

    [Theory]
    [MemberData(nameof(Documents))]
    public void Utf8_and_string_input_give_equal_documents(string path)
    {
        string text = SharedDocuments.Read(path);

        CascadeDocument fromBytes = CascadeDocumentSerializer.Deserialize(Encoding.UTF8.GetBytes(text));

        Assert.Equal(CascadeDocumentSerializer.Serialize(CascadeDocumentSerializer.Deserialize(text)), CascadeDocumentSerializer.Serialize(fromBytes));
    }

    [Fact]
    public void Design_fixture_reads_every_design_record_and_an_unresolved_style()
    {
        CascadeDocument document = CascadeDocumentSerializer.Deserialize(SharedDocuments.Read("fixtures/design.cascade.json"));

        Assert.Null(document.Style);
        Assert.Equal(DecisionStatus.Unresolved, document.Design.System.StyleDecision.Status);
        Assert.Null(document.Design.System.StyleDecision.Source);
        DraftEdge draft = Assert.IsType<DraftEdge>(document.Edges.Single(edge => edge.Id == "e-draft"));
        Assert.Equal("Nightly export of settled orders", draft.Spec.Intent);
        Assert.Null(Assert.IsType<DraftEdge>(document.Edges.Single(edge => edge.Id == "e-draft-bare")).Spec.Intent);

        ApplicationDesign orders = document.Design.Applications[0];
        Assert.Equal(ApplicationOrganization.VerticalSlice, orders.Organization);
        Assert.Equal(DecisionStrength.Preference, orders.OrganizationDecision.Strength);
        Assert.Equal(DependencyRuleKind.Forbidden, orders.DependencyRules[1].Rule);
        Assert.Null(document.Design.Applications[1].Organization);
        Assert.Equal(DecisionStatus.Delegated, document.Design.Applications[1].OrganizationDecision.Status);

        Assert.Equal(DecisionSource.Recommendation, document.Design.Technologies[0].Decision.Source);
        Assert.Equal(ScopeLevel.Application, document.Design.Technologies[1].Scope.Level);
        Assert.Null(document.Design.Technologies[2].Choice);
        Assert.Equal(EngineeringPattern.TransactionalOutbox, document.Design.Patterns[0].Pattern);

        QualityRequirement latency = document.Design.QualityRequirements[0];
        Assert.Equal(QualityDimension.PerformanceScaling, latency.Attribute);
        Assert.Equal(new QualityTarget { Metric = "p95 latency", Comparator = TargetComparator.AtMost, Value = 250, Unit = "ms" }, latency.Target);
        Assert.Null(document.Design.QualityRequirements[1].Target);
        Assert.Equal(DesignDecisionStatus.Accepted, document.Design.Decisions[0].Status);
        Assert.Single(document.Design.Constraints);
        Assert.Single(document.Design.Assumptions);
    }

    [Fact]
    public void Full_fixture_deserializes_every_variant_to_its_type()
    {
        CascadeDocument document = CascadeDocumentSerializer.Deserialize(SharedDocuments.Read("fixtures/full.cascade.json"));

        Type[] nodeTypes = [.. document.Nodes.Select(node => node.GetType()).Distinct()];
        Assert.Equal(8, nodeTypes.Length);
        Assert.Equal(5, document.Edges.Select(edge => edge.GetType()).Distinct().Count());

        var service = Assert.IsType<ServiceNode>(document.Nodes.Single(node => node.Id == "n-svc"));
        Type[] stepTypes = [.. service.Spec.Operations.SelectMany(operation => operation.Steps).Select(step => step.GetType()).Distinct()];
        Assert.Equal([typeof(CallStep), typeof(QueryStep), typeof(CacheGetStep), typeof(CacheSetStep), typeof(PublishStep)], stepTypes);
        Assert.IsType<LogNormalDistribution>(service.Sim!.ProcessingTime);

        Scenario scenario = document.Simulation!.Scenarios[0];
        Assert.Equal(uint.MaxValue, scenario.Seed);
        Assert.Equal(5, scenario.Traffic.Select(traffic => traffic.Pattern.GetType()).Distinct().Count());
        Assert.Equal(6, scenario.Faults.Select(fault => fault.GetType()).Distinct().Count());
        Assert.Equal(3_600_000_000L, Assert.IsType<LatencyFault>(scenario.Faults[1]).AddedUs);

        var publish = Assert.IsType<PublishEdge>(document.Edges.Single(edge => edge.Id == "e-svc-pub"));
        Assert.Equal(1e-7, publish.Sim!.DropProbability);
        Assert.Equal("ch-q", publish.Target.ChannelId);
        Assert.Null(document.Edges.OfType<HttpEdge>().First().Spec.TimeoutMs);
        Assert.Equal(DeploymentTarget.Local, document.Implementation.Deployment.Target);
        Assert.Contains('\u2028', document.Description);
    }

    [Fact]
    public void Discriminators_may_follow_other_properties()
    {
        string text = SharedDocuments.Read("fixtures/full.cascade.json")
            .Replace("\"kind\": \"cache\",\n      \"id\": \"n-cache\",", "\"id\": \"n-cache\",\n      \"kind\": \"cache\",", StringComparison.Ordinal);
        Assert.Contains("\"id\": \"n-cache\",\n      \"kind\": \"cache\"", text, StringComparison.Ordinal);

        CascadeDocument document = CascadeDocumentSerializer.Deserialize(text);

        Assert.IsType<CacheNode>(document.Nodes.Single(node => node.Id == "n-cache"));
        Assert.Equal(SharedDocuments.Read("fixtures/full.cascade.json"), CascadeDocumentSerializer.Serialize(document));
    }
}
