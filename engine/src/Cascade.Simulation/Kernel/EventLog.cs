using System.Buffers.Binary;

namespace Cascade.Simulation.Kernel;

/// <summary>
/// Append-only event store with columnar backing arrays (one array per field) and a
/// running FNV-1a fingerprint over every appended record.
/// </summary>
/// <remarks>
/// <para>
/// Columns keep memory at <see cref="RecordSize"/> bytes per event and let
/// <see cref="DrainBatch"/> serialize a contiguous range without per-object allocation. Only
/// records that have not been drained are held: draining everything resets the columns, so a
/// host that drains after every slice keeps memory bounded by one slice's output, however long
/// the run. Capacity doubles on demand, so appends are amortized O(1).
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
    /// Size of one encoded record in bytes: time (int64) + kind (uint8) + node (int32) + edge
    /// (int32) + correlation (int32) + value (int32) + detail (int32), little-endian, no padding.
    /// </summary>
    public const int RecordSize = 29;

    private long[] _times;
    private byte[] _kinds;
    private int[] _nodes;
    private int[] _edges;
    private int[] _correlations;
    private int[] _values;
    private int[] _details;

    // Absolute index of the record stored at column position 0; every earlier record was drained.
    private int _base;

    /// <summary>Creates an empty log.</summary>
    /// <param name="initialCapacity">Initial number of records the columns can hold before growing.</param>
    public EventLog(int initialCapacity = 4096)
    {
        ArgumentOutOfRangeException.ThrowIfLessThan(initialCapacity, 1);
        _times = new long[initialCapacity];
        _kinds = new byte[initialCapacity];
        _nodes = new int[initialCapacity];
        _edges = new int[initialCapacity];
        _correlations = new int[initialCapacity];
        _values = new int[initialCapacity];
        _details = new int[initialCapacity];
    }

    /// <summary>Total number of records appended, including drained ones.</summary>
    public int Count { get; private set; }

    /// <summary>FNV-1a 64-bit hash over all records appended so far.</summary>
    public ulong Fingerprint { get; private set; } = StableHash.OffsetBasis;

    /// <summary>Number of records appended and not yet drained.</summary>
    public int PendingCount => Count - _base;

    /// <summary>Gets a record that has not been drained yet.</summary>
    /// <param name="index">Absolute record index: at least <see cref="Count"/> − <see cref="PendingCount"/> and less than <see cref="Count"/>.</param>
    public SimEventRecord this[int index]
    {
        get
        {
            ArgumentOutOfRangeException.ThrowIfLessThan(index, _base);
            ArgumentOutOfRangeException.ThrowIfGreaterThanOrEqual(index, Count);
            int i = index - _base;
            return new(_times[i], (EventKind)_kinds[i], _nodes[i], _edges[i], _correlations[i], _values[i], _details[i]);
        }
    }

    /// <summary>Appends a record and folds it into the fingerprint.</summary>
    /// <param name="time">Virtual time in microseconds.</param>
    /// <param name="kind">Event type.</param>
    /// <param name="node">Component index, or -1.</param>
    /// <param name="edge">Connection index, or -1.</param>
    /// <param name="correlation">Originating request identifier, or -1.</param>
    /// <param name="value">First kind-specific value.</param>
    /// <param name="detail">Second kind-specific value.</param>
    public void Append(long time, EventKind kind, int node, int edge, int correlation, int value = 0, int detail = 0)
    {
        int i = Count - _base;
        if (i == _times.Length)
        {
            Grow();
        }

        _times[i] = time;
        _kinds[i] = (byte)kind;
        _nodes[i] = node;
        _edges[i] = edge;
        _correlations[i] = correlation;
        _values[i] = value;
        _details[i] = detail;
        Count++;

        ulong hash = Fingerprint;
        hash = StableHash.Mix(hash, time);
        hash = StableHash.Mix(hash, (byte)kind);
        hash = StableHash.Mix(hash, node);
        hash = StableHash.Mix(hash, edge);
        hash = StableHash.Mix(hash, correlation);
        hash = StableHash.Mix(hash, value);
        Fingerprint = StableHash.Mix(hash, detail);
    }

    /// <summary>
    /// Encodes up to <paramref name="maxRecords"/> of the oldest undrained records as consecutive
    /// <see cref="RecordSize"/>-byte little-endian rows and marks them as drained.
    /// </summary>
    /// <param name="maxRecords">Upper bound on records returned, so one batch stays below a message-size budget.</param>
    /// <returns>The encoded rows; empty when nothing is pending.</returns>
    public byte[] DrainBatch(int maxRecords = int.MaxValue)
    {
        ArgumentOutOfRangeException.ThrowIfLessThan(maxRecords, 1);
        int count = Math.Min(PendingCount, maxRecords);
        byte[] buffer = new byte[count * RecordSize];
        Span<byte> span = buffer;
        for (int i = 0; i < count; i++)
        {
            Span<byte> row = span.Slice(i * RecordSize, RecordSize);
            BinaryPrimitives.WriteInt64LittleEndian(row, _times[i]);
            row[8] = _kinds[i];
            BinaryPrimitives.WriteInt32LittleEndian(row[9..], _nodes[i]);
            BinaryPrimitives.WriteInt32LittleEndian(row[13..], _edges[i]);
            BinaryPrimitives.WriteInt32LittleEndian(row[17..], _correlations[i]);
            BinaryPrimitives.WriteInt32LittleEndian(row[21..], _values[i]);
            BinaryPrimitives.WriteInt32LittleEndian(row[25..], _details[i]);
        }

        Discard(count);
        return buffer;
    }

    // Shifts the undrained tail to the front of the columns. Draining is normally complete, in
    // which case nothing moves.
    private void Discard(int count)
    {
        int remaining = PendingCount - count;
        if (remaining > 0)
        {
            Array.Copy(_times, count, _times, 0, remaining);
            Array.Copy(_kinds, count, _kinds, 0, remaining);
            Array.Copy(_nodes, count, _nodes, 0, remaining);
            Array.Copy(_edges, count, _edges, 0, remaining);
            Array.Copy(_correlations, count, _correlations, 0, remaining);
            Array.Copy(_values, count, _values, 0, remaining);
            Array.Copy(_details, count, _details, 0, remaining);
        }

        _base += count;
    }

    private void Grow()
    {
        int capacity = _times.Length * 2;
        Array.Resize(ref _times, capacity);
        Array.Resize(ref _kinds, capacity);
        Array.Resize(ref _nodes, capacity);
        Array.Resize(ref _edges, capacity);
        Array.Resize(ref _correlations, capacity);
        Array.Resize(ref _values, capacity);
        Array.Resize(ref _details, capacity);
    }
}
