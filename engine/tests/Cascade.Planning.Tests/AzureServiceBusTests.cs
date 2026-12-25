using System.Text.Json.Nodes;

namespace Cascade.Planning.Tests;

/// <summary>Service Bus accepts only its own clients, whichever language a component uses.</summary>
public sealed class AzureServiceBusTests
{
    [Theory]
    [InlineData("rabbitmq")]
    [InlineData("amqplib")]
    [InlineData("pika")]
    [InlineData("rabbitmq-amqp-java")]
    [InlineData("spring-amqp")]
    [InlineData("google-cloud-pubsub-js")]
    public void Another_client_is_reported_for_each_component_that_uses_it(string client)
    {
        string[] messages = Mismatches(WithClient("node-services", "azure-service-bus-js", client));

        Assert.Equal(2, messages.Length);
        Assert.All(messages, m => Assert.Contains(" does not work with Service Bus, which hosts ", m, StringComparison.Ordinal));
    }

    [Theory]
    [InlineData("azure-service-bus-dotnet")]
    [InlineData("azure-service-bus-js")]
    [InlineData("azure-service-bus-python")]
    [InlineData("azure-service-bus-java")]
    public void A_service_bus_client_fits_service_bus_and_no_other_broker_service(string client)
    {
        Assert.Empty(Mismatches(WithClient("node-services", "azure-service-bus-js", client)));
        Assert.Equal(2, Mismatches(WithClient("aws-services", "amqplib", client)).Length);
        Assert.Equal(2, Mismatches(WithClient("gcp-services", "google-cloud-pubsub-js", client)).Length);
    }

    private static string[] Mismatches(CascadeDocument document) =>
        [.. ArchitectureValidator.Validate(document).Issues.Where(i => i.Code == "CAS-W012").Select(i => i.Message)];

    private static CascadeDocument WithClient(string fixture, string from, string to) => Fixtures.Mutate(fixture, json =>
    {
        foreach (JsonNode? technology in json["design"]!["technologies"]!.AsArray())
        {
            if ((string?)technology!["choice"] == from)
            {
                technology["choice"] = to;
            }
        }
    });
}
