namespace Cascade.Simulation.Runtime;

internal enum CallKind : byte
{
    Http,
    Query,
    CacheGet,
    CacheSet,
    Publish,
}
