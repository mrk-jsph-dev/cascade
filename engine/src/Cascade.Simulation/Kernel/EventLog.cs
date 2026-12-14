using System.Buffers.Binary;

namespace Cascade.Simulation.Kernel;

/// <summary>
/// Append-only event store with columnar backing arrays (one array per field) and a
/// running FNV-1a fingerprint over every appended record.
/// </summary>
/// <remarks>
/// <para>
/// Columns keep memory at 21 bytes per event and let <see cref="DrainBatch"/> serialize a
/// contiguous range without per-object allocation. Capacity doubles on demand, so appends are
/// amortized O(1).
/// </para>
/// <para>
/// The fingerprint mixes every field of every record in append order. Two runs have equal
/// fingerprints exactly when they produced the same event stream (up to hash collisions),
/// which is how cross-runtime determinism is verified without shipping whole logs around.
/// </para>
/// </remarks>
public sealed class EventLog
{
    /// <summary>
    /// Size of one encoded record in bytes: time (int64) + kind (uint8) + node (int32)
    /// + correlation (int32) + attribute (int32), little-endian, no padding.
    /// </summary>
    public const int RecordSize = 21;

    private long[] _times;
    private byte[] _kinds;
    private int[] _nodes;
    private int[] _correlations;
    private int[] _attributes;
    private int _flushed;

    /// <summary>Creates an empty log.</summary>
    /// <param name="initialCapacity">Initial number of records the columns can hold before growing.</param>
    public EventLog(int initialCapacity = 4096)
    {
        ArgumentOutOfRangeException.ThrowIfLessThan(initialCapacity, 1);
        _times = new long[initialCapacity];
        _kinds = new byte[initialCapacity];
        _nodes = new int[initialCapacity];
        _correlations = new int[initialCapacity];
        _attributes = new int[initialCapacity];
    }

    /// <summary>Total number of records appended.</summary>
    public int Count { get; private set; }

    /// <summary>FNV-1a 64-bit hash over all records appended so far.</summary>
    public ulong Fingerprint { get; private set; } = StableHash.OffsetBasis;

    /// <summary>Number of records appended since the last <see cref="DrainBatch"/>.</summary>
    public int PendingCount => Count - _flushed;

    /// <summary>Gets the record at <paramref name="index"/>.</summary>
    /// <param name="index">Zero-based record index, less than <see cref="Count"/>.</param>
    public SimEventRecord this[int index]
    {
        get
        {
            ArgumentOutOfRangeException.ThrowIfGreaterThanOrEqual((uint)index, (uint)Count, nameof(index));
            return new(_times[index], (EventKind)_kinds[index], _nodes[index], _correlations[index], _attributes[index]);
        }
    }

    /// <summary>Appends a record and folds it into the fingerprint.</summary>
    /// <param name="time">Virtual time in microseconds.</param>
    /// <param name="kind">Event type.</param>
    /// <param name="node">Emitting component index.</param>
    /// <param name="correlation">Originating request identifier.</param>
    /// <param name="attribute">Kind-specific value.</param>
    public void Append(long time, EventKind kind, int node, int correlation, int attribute = 0)
    {
        if (Count == _times.Length)
        {
            Grow();
        }

        _times[Count] = time;
        _kinds[Count] = (byte)kind;
        _nodes[Count] = node;
        _correlations[Count] = correlation;
        _attributes[Count] = attribute;
        Count++;

        ulong hash = Fingerprint;
        hash = StableHash.Mix(hash, time);
        hash = StableHash.Mix(hash, (byte)kind);
        hash = StableHash.Mix(hash, node);
        hash = StableHash.Mix(hash, correlation);
        Fingerprint = StableHash.Mix(hash, attribute);
    }

    /// <summary>
    /// Encodes the records appended since the previous call as consecutive
    /// <see cref="RecordSize"/>-byte little-endian rows and marks them as drained.
    /// </summary>
    /// <returns>The encoded rows; empty when nothing is pending.</returns>
    public byte[] DrainBatch()
    {
        int pending = PendingCount;
        byte[] buffer = new byte[pending * RecordSize];
        Span<byte> span = buffer;
        for (int i = 0; i < pending; i++)
        {
            int source = _flushed + i;
            Span<byte> row = span.Slice(i * RecordSize, RecordSize);
            BinaryPrimitives.WriteInt64LittleEndian(row, _times[source]);
            row[8] = _kinds[source];
            BinaryPrimitives.WriteInt32LittleEndian(row[9..], _nodes[source]);
            BinaryPrimitives.WriteInt32LittleEndian(row[13..], _correlations[source]);
            BinaryPrimitives.WriteInt32LittleEndian(row[17..], _attributes[source]);
        }

        _flushed = Count;
        return buffer;
    }

    private void Grow()
    {
        int capacity = _times.Length * 2;
        Array.Resize(ref _times, capacity);
        Array.Resize(ref _kinds, capacity);
        Array.Resize(ref _nodes, capacity);
        Array.Resize(ref _correlations, capacity);
        Array.Resize(ref _attributes, capacity);
    }
}
