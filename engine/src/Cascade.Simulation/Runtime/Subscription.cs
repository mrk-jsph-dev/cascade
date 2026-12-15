namespace Cascade.Simulation.Runtime;

/// <summary>
/// A broker queue: a queue channel has one, shared by its consumers (competing consumers); a topic
/// has one per consume connection, each receiving every message.
/// </summary>
internal sealed class Subscription
{
    public required NodeState Broker { get; init; }

    public required ChannelState Channel { get; init; }

    public List<ConsumerBinding> Consumers { get; } = [];

    /// <summary>Messages visible to consumers, oldest first.</summary>
    public Queue<Delivery> Ready { get; } = new();

    /// <summary>Messages counted against capacity: ready plus still in broker transit.</summary>
    public int Held { get; set; }

    public int NextConsumer { get; set; }

    /// <summary>Connection used to label broker-side events: the first consume connection, or -1.</summary>
    public int LabelEdge => Consumers.Count > 0 ? Consumers[0].Edge : -1;
}
