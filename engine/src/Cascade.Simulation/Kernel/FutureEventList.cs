namespace Cascade.Simulation.Kernel;

/// <summary>
/// The pending-event set of the discrete-event kernel: a bounded binary min-heap ordered by
/// virtual time, then by insertion sequence.
/// </summary>
/// <remarks>
/// Each enqueue is stamped with a monotonically increasing sequence number. Comparing on
/// (time, sequence) makes the order total, so events scheduled for the same microsecond come
/// out first-in-first-out regardless of heap shape. Without this tie-break, equal-time events
/// would be processed in an order determined by heap layout, and runs would not be reproducible.
/// The heap grows by doubling up to <see cref="MaxPending"/>; beyond that, enqueue fails
/// instead of consuming unbounded memory.
/// </remarks>
/// <typeparam name="T">Event payload, stored inline in the heap array.</typeparam>
public sealed class FutureEventList<T>
    where T : struct
{
    private Entry[] _heap;
    private long _nextSequence;

    /// <summary>Creates an empty list.</summary>
    /// <param name="initialCapacity">Initial heap array size.</param>
    /// <param name="maxPending">Maximum number of simultaneously pending events.</param>
    public FutureEventList(int initialCapacity, int maxPending)
    {
        ArgumentOutOfRangeException.ThrowIfLessThan(initialCapacity, 1);
        ArgumentOutOfRangeException.ThrowIfLessThan(maxPending, initialCapacity);
        _heap = new Entry[initialCapacity];
        MaxPending = maxPending;
    }

    /// <summary>Number of pending events.</summary>
    public int Count { get; private set; }

    /// <summary>Upper bound on pending events.</summary>
    public int MaxPending { get; }

    /// <summary>True when no events are pending.</summary>
    public bool IsEmpty => Count == 0;

    /// <summary>Time of the earliest pending event, or <see cref="long.MaxValue"/> when empty.</summary>
    public long PeekTime => Count > 0 ? _heap[0].Time : long.MaxValue;

    /// <summary>Schedules an event by sifting it up from the end of the heap.</summary>
    /// <param name="time">Virtual time at which the event fires.</param>
    /// <param name="payload">Event data.</param>
    /// <returns>False when <see cref="MaxPending"/> events are already pending.</returns>
    public bool TryEnqueue(long time, in T payload)
    {
        if (Count == MaxPending)
        {
            return false;
        }

        if (Count == _heap.Length)
        {
            Array.Resize(ref _heap, Math.Min(_heap.Length * 2, MaxPending));
        }

        var entry = new Entry(time, _nextSequence++, payload);
        int index = Count++;
        while (index > 0)
        {
            int parent = (index - 1) >> 1;
            if (!Precedes(entry, _heap[parent]))
            {
                break;
            }

            _heap[index] = _heap[parent];
            index = parent;
        }

        _heap[index] = entry;
        return true;
    }

    /// <summary>
    /// Removes the earliest event: the root is returned and the last leaf is sifted down from
    /// the root to restore heap order.
    /// </summary>
    /// <param name="time">Virtual time of the removed event.</param>
    /// <param name="payload">Data of the removed event.</param>
    /// <returns>False when the list is empty.</returns>
    public bool TryDequeue(out long time, out T payload)
    {
        if (Count == 0)
        {
            time = 0;
            payload = default;
            return false;
        }

        Entry root = _heap[0];
        Entry last = _heap[--Count];
        _heap[Count] = default;

        if (Count > 0)
        {
            int index = 0;
            while (true)
            {
                int child = (index << 1) + 1;
                if (child >= Count)
                {
                    break;
                }

                if (child + 1 < Count && Precedes(_heap[child + 1], _heap[child]))
                {
                    child++;
                }

                if (!Precedes(_heap[child], last))
                {
                    break;
                }

                _heap[index] = _heap[child];
                index = child;
            }

            _heap[index] = last;
        }

        time = root.Time;
        payload = root.Payload;
        return true;
    }

    private static bool Precedes(in Entry a, in Entry b) =>
        a.Time < b.Time || (a.Time == b.Time && a.Sequence < b.Sequence);

    private readonly record struct Entry(long Time, long Sequence, T Payload);
}
