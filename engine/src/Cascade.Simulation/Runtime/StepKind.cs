namespace Cascade.Simulation.Runtime;

internal enum StepKind : byte
{
    Call,
    Query,
    CacheGet,
    CacheSet,
    Publish,
    OutboxPublish,
}
