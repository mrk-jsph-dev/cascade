using static System.FormattableString;
using M = Cascade.Planning.Package.MarkdownText;

namespace Cascade.Planning.Package;

/// <summary>
/// What the components offer each other: the operations of services and workers, the channels of
/// message brokers and the data they exchange, each written only when the design has some.
/// </summary>
internal sealed partial class PlanDocuments
{
    private void WriteInterfaces(M md)
    {
        var operations = document.Nodes.SelectMany(n => (n switch
        {
            ServiceNode service => service.Spec.Operations,
            WorkerNode worker => worker.Spec.Operations,
            _ => [],
        }).Select(o => (Node: n, Operation: o))).ToList();
        if (operations.Count > 0)
        {
            md.Heading(2, "Operations").Paragraph("What services and workers do, and what starts it.")
                .Line("| Component | Operation | Starts with | Data in | Data out |").Line("|---|---|---|---|---|");
            foreach ((Node node, Operation operation) in operations)
            {
                (string start, string? input, string? output) = operation.Trigger switch
                {
                    HttpTrigger http => ($"{http.Method.ToString().ToUpperInvariant()} {M.Text(http.Path)}", http.RequestContractId, http.ResponseContractId),
                    MessageTrigger message => (MessageStart(message), message.ContractId, null),
                    _ => throw new InvalidOperationException("Unknown trigger."),
                };
                md.Line($"| {NodeName(node.Id)} | {M.Text(operation.Name)} | {start} | {ContractName(input)} | {ContractName(output)} |");
            }

            md.Line();
        }

        var channels = document.Nodes.OfType<BrokerNode>().SelectMany(b => b.Spec.Channels.Select(c => (Broker: b, Channel: c))).ToList();
        if (channels.Count > 0)
        {
            md.Heading(2, "Message channels")
                .Line("| Broker | Channel | Kind | Messages that keep failing |").Line("|---|---|---|---|");
            foreach ((BrokerNode broker, Channel channel) in channels)
            {
                md.Line($"| {NodeName(broker.Id)} | {M.Text(channel.Name)} | {(channel.Type == ChannelType.Topic ? "Topic: every subscriber gets each message" : "Queue: one consumer gets each message")} | {(channel.DeadLetter ? "Moved to a dead-letter queue" : "Dropped")} |");
            }

            md.Line();
        }

        if (document.Contracts.Count > 0)
        {
            md.Heading(2, "Data contracts").Paragraph("The data exchanged. A question mark means the field is optional.")
                .Line("| Name | Used as | Fields |").Line("|---|---|---|");
            foreach (Contract contract in document.Contracts)
            {
                string fields = contract.Fields.Count == 0 ? "None recorded" : string.Join(", ", contract.Fields.Select(FieldText));
                md.Line(Invariant($"| {ContractName(contract.Id)} | {contract.Kind} | {fields} |"));
            }

            md.Line();
        }
    }

    private string MessageStart(MessageTrigger trigger) =>
        document.Edges.FirstOrDefault(e => e.Id == trigger.EdgeId) is ConsumeEdge consume ? $"A message on {ChannelName(consume.Source)}" : "A message";

    // What a connection carries, or what the designer says it is for.
    private string ConnectionDetails(Edge edge) => edge switch
    {
        UsesEdge { Spec.Description: { } purpose } when !string.IsNullOrWhiteSpace(purpose) => M.Text(purpose),
        DraftEdge { Spec.Intent: { } intent } when !string.IsNullOrWhiteSpace(intent) => $"The designer's note: {M.Quoted(intent)}",
        PublishEdge publish => $"Channel {ChannelName(publish.Target)}",
        ConsumeEdge consume => $"Channel {ChannelName(consume.Source)}{(consume.Spec.Idempotency == ConsumerIdempotency.Inbox ? ". Repeated messages are skipped" : string.Empty)}",
        _ => "–",
    };

    private string ChannelName(ChannelEndpoint end) =>
        document.Nodes.OfType<BrokerNode>().FirstOrDefault(b => b.Id == end.NodeId)?.Spec.Channels.FirstOrDefault(c => c.Id == end.ChannelId) is { } channel
            ? M.Text(channel.Name)
            : "that is no longer in the design";

    // Two versions of a contract share a name, so later versions say which one they are.
    private string ContractName(string? id) => document.Contracts.FirstOrDefault(c => c.Id == id) switch
    {
        null => "–",
        { Version: > 1 } contract => Invariant($"{M.Text(contract.Name)} v{contract.Version}"),
        { } contract => M.Text(contract.Name),
    };

    private string FieldText(ContractField field)
    {
        string type = field.Type switch
        {
            FieldType.String => "text",
            FieldType.Int or FieldType.Long => "whole number",
            FieldType.Decimal => "decimal",
            FieldType.Bool => "yes/no",
            FieldType.DateTime => "date and time",
            FieldType.Guid => "unique id",
            FieldType.Ref => ContractName(field.RefContractId),
            _ => throw new ArgumentOutOfRangeException(nameof(field)),
        };
        return $"{M.Text(field.Name)}{(field.Required ? string.Empty : "?")} ({(field.List ? $"list of {type}" : type)})";
    }
}
