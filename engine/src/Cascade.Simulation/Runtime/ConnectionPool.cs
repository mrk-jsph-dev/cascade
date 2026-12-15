namespace Cascade.Simulation.Runtime;

/// <summary>The connections one component holds to a database, with the queries waiting for one.</summary>
internal sealed class ConnectionPool(int size)
{
    public int Size { get; } = size;

    public int InUse { get; set; }

    public Queue<(Call Call, int Token)> Waiting { get; } = new();
}
