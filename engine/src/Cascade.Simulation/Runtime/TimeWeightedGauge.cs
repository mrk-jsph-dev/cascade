namespace Cascade.Simulation.Runtime;

/// <summary>
/// Integrates a step-valued quantity (queue depth, busy workers) over virtual time, so a bucket can
/// report its time-weighted average and its maximum.
/// </summary>
/// <remarks>
/// The area under the curve is accumulated in value × microseconds each time the value changes.
/// Averages are exact integer arithmetic: no floating point touches the accumulated state.
/// </remarks>
internal sealed class TimeWeightedGauge
{
    private long _since;
    private long _area;

    public int Value { get; private set; }

    public int Max { get; private set; }

    public void Add(long now, int delta) => Set(now, Value + delta);

    public void Set(long now, int value)
    {
        _area += Value * (now - _since);
        _since = now;
        Value = value;
        if (value > Max)
        {
            Max = value;
        }
    }

    /// <summary>
    /// Closes the interval that started at the previous close and ends at <paramref name="end"/>:
    /// returns the average in thousandths of a unit and the maximum, then starts the next interval
    /// at the current value.
    /// </summary>
    public (int AverageMilli, int Max) Close(long start, long end)
    {
        _area += Value * (end - _since);
        _since = end;
        long width = Math.Max(1, end - start);
        int average = (int)Math.Min(int.MaxValue, _area * 1000 / width);
        int max = Max;
        _area = 0;
        Max = Value;
        return (average, max);
    }
}
