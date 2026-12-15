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
    public void Full_fixture_deserializes_every_variant_to_its_type()
    {
        CascadeDocument document = CascadeDocumentSerializer.Deserialize(SharedDocuments.Read("fixtures/full.cascade.json"));

        Type[] nodeTypes = [.. document.Nodes.Select(node => node.GetType()).Distinct()];
        Assert.Equal(8, nodeTypes.Length);
        Assert.Equal(5, document.Edges.Select(edge => edge.GetType()).Distinct().Count());

        var service = Assert.IsType<ServiceNode>(document.Nodes.Single(node => node.Id == "n-svc"));
        Type[] stepTypes = [.. service.Spec.Operations.SelectMany(operation => operation.Steps).Select(step => step.GetType()).Distinct()];
        Assert.Equal([typeof(CallStep), typeof(QueryStep), typeof(CacheGetStep), typeof(CacheSetStep), typeof(PublishStep)], stepTypes);
        Assert.IsType<LogNormalDistribution>(service.Sim.ProcessingTime);

        Scenario scenario = document.Simulation.Scenarios[0];
        Assert.Equal(uint.MaxValue, scenario.Seed);
        Assert.Equal(5, scenario.Traffic.Select(traffic => traffic.Pattern.GetType()).Distinct().Count());
        Assert.Equal(6, scenario.Faults.Select(fault => fault.GetType()).Distinct().Count());
        Assert.Equal(3_600_000_000L, Assert.IsType<LatencyFault>(scenario.Faults[1]).AddedUs);

        var publish = Assert.IsType<PublishEdge>(document.Edges.Single(edge => edge.Id == "e-svc-pub"));
        Assert.Equal(1e-7, publish.Sim.DropProbability);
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
