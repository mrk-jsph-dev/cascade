using Cascade.Model;

namespace Cascade.Simulation.Runtime;

/// <summary>
/// Failure-ratio circuit breaker over a rolling time window, with the closed → open → half-open
/// state machine used by .NET resilience pipelines.
/// </summary>
/// <remarks>
/// <para>
/// The window is split into <see cref="Slots"/> equal slots in a ring; a slot is reused when its
/// absolute slot number falls out of the window, so the counts always cover the last
/// <c>windowMs</c> (to slot granularity) without storing individual calls.
/// </para>
/// <para>
/// While closed, each failed attempt checks whether the window holds at least
/// <c>minThroughput</c> attempts and the failure ratio reached <c>failureRatio</c>; if so the breaker
/// opens for <c>breakMs</c>. The host schedules the transition to half-open (so it appears in the
/// event stream at the moment the break elapses). Half-open admits one probe: success closes the
/// breaker with a fresh window, failure reopens it. Attempts that complete while open were started
/// before it opened and are not counted.
/// </para>
/// </remarks>
internal sealed class CircuitBreaker
{
    private const int Slots = 10;

    private readonly CircuitBreakerPolicy _policy;
    private readonly long _slotMicros;
    private readonly long[] _slotNumbers = new long[Slots];
    private readonly int[] _successes = new int[Slots];
    private readonly int[] _failures = new int[Slots];
    private bool _probeInFlight;

    public CircuitBreaker(CircuitBreakerPolicy policy)
    {
        _policy = policy;
        _slotMicros = Math.Max(1, policy.WindowMs * 1000L / Slots);
        Array.Fill(_slotNumbers, -1);
    }

    public BreakerState State { get; private set; } = BreakerState.Closed;

    /// <summary>Incremented on every opening, so a stale half-open timer can be recognized.</summary>
    public int Generation { get; private set; }

    public long BreakMicros => _policy.BreakMs * 1000L;

    /// <summary>Failures and attempts in the window when the breaker last opened.</summary>
    public (int Failures, int Total) LastTrip { get; private set; }

    /// <summary>Whether an attempt may start now. In half-open state only one probe is admitted.</summary>
    public bool TryAcquire()
    {
        switch (State)
        {
            case BreakerState.Closed:
                return true;
            case BreakerState.HalfOpen when !_probeInFlight:
                _probeInFlight = true;
                return true;
            default:
                return false;
        }
    }

    /// <summary>Records an attempt's outcome and returns the resulting transition, if any.</summary>
    public BreakerState? Record(long now, bool success)
    {
        switch (State)
        {
            case BreakerState.HalfOpen:
                _probeInFlight = false;
                if (success)
                {
                    State = BreakerState.Closed;
                    Array.Fill(_slotNumbers, -1);
                    return BreakerState.Closed;
                }

                Open(0, 0);
                return BreakerState.Open;
            case BreakerState.Open:
                return null;
        }

        long slotNumber = now / _slotMicros;
        int slot = (int)(slotNumber % Slots);
        if (_slotNumbers[slot] != slotNumber)
        {
            _slotNumbers[slot] = slotNumber;
            _successes[slot] = 0;
            _failures[slot] = 0;
        }

        if (success)
        {
            _successes[slot]++;
            return null;
        }

        _failures[slot]++;
        int failures = 0;
        int total = 0;
        for (int i = 0; i < Slots; i++)
        {
            if (_slotNumbers[i] > slotNumber - Slots)
            {
                failures += _failures[i];
                total += _failures[i] + _successes[i];
            }
        }

        if (total >= _policy.MinThroughput && failures >= _policy.FailureRatio * total)
        {
            Open(failures, total);
            return BreakerState.Open;
        }

        return null;
    }

    /// <summary>Moves an open breaker to half-open when the timer of the current opening fires.</summary>
    public bool TryHalfOpen(int generation)
    {
        if (State != BreakerState.Open || generation != Generation)
        {
            return false;
        }

        State = BreakerState.HalfOpen;
        _probeInFlight = false;
        return true;
    }

    private void Open(int failures, int total)
    {
        State = BreakerState.Open;
        Generation++;
        LastTrip = (failures, total);
    }
}
