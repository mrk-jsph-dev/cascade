using System.Buffers.Binary;
using Cascade.Simulation.Kernel;

namespace Cascade.Simulation.Runtime;

/// <summary>
/// Per-second metric rows produced by a <see cref="SimulationRun"/>, buffered until a host drains
/// them, and fingerprinted like the event log.
/// </summary>
/// <remarks>
/// <para>
/// Node rows are dense: every bucket has one row for the clients (node −1) followed by one row per
/// component in document order. Edge rows are sparse: a connection gets a row only when something
/// happened on it or its circuit breaker or a fault gives it a state worth showing.
/// </para>
/// <para>
/// Node row fields (int32, little-endian): second, node, arrivals, completions, errors, rejected,
/// p50 µs, p95 µs, p99 µs, max µs, average queue (thousandths), max queue, average busy
/// (thousandths), capacity, in flight at bucket end, flags (bit 0 up, bit 1 a fault is active).
/// Edge row fields: second, edge, count, errors, breaker state (<see cref="BreakerState"/>), flags
/// (bit 0 a fault is active).
/// </para>
/// </remarks>
public sealed class MetricsRecorder
{
    /// <summary>Width of one bucket in virtual microseconds.</summary>
    public const long BucketMicros = 1_000_000;

    /// <summary>Fields per node row.</summary>
    public const int NodeRowFields = 16;

    /// <summary>Fields per edge row.</summary>
    public const int EdgeRowFields = 6;

    private readonly RowBuffer _nodes = new(NodeRowFields);
    private readonly RowBuffer _edges = new(EdgeRowFields);

    /// <summary>FNV-1a hash over every row produced, in order.</summary>
    public ulong Fingerprint { get; private set; } = StableHash.OffsetBasis;

    /// <summary>Buckets closed so far.</summary>
    public int BucketsClosed { get; internal set; }

    /// <summary>Bytes of rows not yet drained.</summary>
    public long PendingBytes => (_nodes.PendingRows * NodeRowFields * 4L) + (_edges.PendingRows * EdgeRowFields * 4L);

    /// <summary>Node rows not yet drained.</summary>
    public int PendingNodeRows => _nodes.PendingRows;

    /// <summary>Edge rows not yet drained.</summary>
    public int PendingEdgeRows => _edges.PendingRows;

    /// <summary>Encodes and removes up to <paramref name="maxRows"/> of the oldest node rows.</summary>
    /// <param name="maxRows">Upper bound on rows returned.</param>
    public byte[] DrainNodeRows(int maxRows = int.MaxValue) => _nodes.Drain(maxRows);

    /// <summary>Encodes and removes up to <paramref name="maxRows"/> of the oldest edge rows.</summary>
    /// <param name="maxRows">Upper bound on rows returned.</param>
    public byte[] DrainEdgeRows(int maxRows = int.MaxValue) => _edges.Drain(maxRows);

    internal void AddNodeRow(ReadOnlySpan<int> row)
    {
        _nodes.Add(row);
        Mix(row);
    }

    internal void AddEdgeRow(ReadOnlySpan<int> row)
    {
        _edges.Add(row);
        Mix(row);
    }

    private void Mix(ReadOnlySpan<int> row)
    {
        ulong hash = Fingerprint;
        foreach (int value in row)
        {
            hash = StableHash.Mix(hash, value);
        }

        Fingerprint = hash;
    }

    private sealed class RowBuffer(int fields)
    {
        private int[] _values = new int[fields * 256];
        private int _length;

        public int PendingRows => _length / fields;

        public void Add(ReadOnlySpan<int> row)
        {
            if (_length + fields > _values.Length)
            {
                Array.Resize(ref _values, _values.Length * 2);
            }

            row.CopyTo(_values.AsSpan(_length));
            _length += fields;
        }

        public byte[] Drain(int maxRows)
        {
            ArgumentOutOfRangeException.ThrowIfLessThan(maxRows, 1);
            int count = Math.Min(PendingRows, maxRows) * fields;
            byte[] bytes = new byte[count * 4];
            for (int i = 0; i < count; i++)
            {
                BinaryPrimitives.WriteInt32LittleEndian(bytes.AsSpan(i * 4), _values[i]);
            }

            Array.Copy(_values, count, _values, 0, _length - count);
            _length -= count;
            return bytes;
        }
    }
}
