namespace Cascade.Generation.Ir;

/// <summary>A message trigger: the consumed queue and its handling.</summary>
internal sealed record MessageTriggerIr
{
    public required string Contract { get; init; }

    /// <summary>Field of the message that keys sample records; null when the contract has no identity field.</summary>
    public string? KeyProperty { get; init; }

    public required ConsumerTopologyIr Topology { get; init; }

    /// <summary>Whether processed message ids are recorded and repeats skipped.</summary>
    public required bool Inbox { get; init; }

    /// <summary>Data source holding the inbox table; null without an inbox.</summary>
    public string? InboxSource { get; init; }
}
