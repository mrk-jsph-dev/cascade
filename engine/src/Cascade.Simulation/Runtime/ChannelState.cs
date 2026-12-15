using Cascade.Model;

namespace Cascade.Simulation.Runtime;

internal sealed class ChannelState
{
    public required int Index { get; init; }

    public required Channel Model { get; init; }

    public List<Subscription> Subscriptions { get; } = [];
}
