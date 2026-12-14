namespace Cascade.Model;

/// <summary>An edge end attached to a channel on a broker node.</summary>
public sealed record ChannelEndpoint
{
    /// <summary>Broker node id.</summary>
    public required string NodeId { get; init; }

    /// <summary>Channel id on that broker.</summary>
    public required string ChannelId { get; init; }
}
