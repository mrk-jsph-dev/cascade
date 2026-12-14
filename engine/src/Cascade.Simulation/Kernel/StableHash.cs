namespace Cascade.Simulation.Kernel;

/// <summary>
/// FNV-1a 64-bit hashing: for each input byte, XOR it into the hash and multiply by the FNV
/// prime. Used to derive random streams from entity identifiers and to fingerprint event logs.
/// </summary>
/// <remarks>
/// <see cref="string.GetHashCode()"/> is randomized per process, so it must never influence
/// simulation results. Multi-byte values are fed least-significant byte first, which makes the
/// hash independent of the host's endianness.
/// </remarks>
public static class StableHash
{
    /// <summary>FNV-1a 64-bit offset basis; the hash value of empty input.</summary>
    public const ulong OffsetBasis = 14695981039346656037UL;

    private const ulong Prime = 1099511628211UL;

    /// <summary>Hashes a string as its UTF-16 code units, two bytes each, little-endian.</summary>
    /// <param name="value">Text to hash.</param>
    public static ulong Fnv1a64(string value)
    {
        ArgumentNullException.ThrowIfNull(value);
        ulong hash = OffsetBasis;
        foreach (char c in value)
        {
            hash = Mix(hash, (byte)c);
            hash = Mix(hash, (byte)(c >> 8));
        }

        return hash;
    }

    /// <summary>Folds one byte into a running hash.</summary>
    /// <param name="hash">Current hash value.</param>
    /// <param name="value">Byte to fold in.</param>
    public static ulong Mix(ulong hash, byte value) => unchecked((hash ^ value) * Prime);

    /// <summary>Folds the eight bytes of a 64-bit value into a running hash, low byte first.</summary>
    /// <param name="hash">Current hash value.</param>
    /// <param name="value">Value to fold in.</param>
    public static ulong Mix(ulong hash, long value)
    {
        for (int shift = 0; shift < 64; shift += 8)
        {
            hash = Mix(hash, (byte)(value >> shift));
        }

        return hash;
    }

    /// <summary>Folds the four bytes of a 32-bit value into a running hash, low byte first.</summary>
    /// <param name="hash">Current hash value.</param>
    /// <param name="value">Value to fold in.</param>
    public static ulong Mix(ulong hash, int value)
    {
        for (int shift = 0; shift < 32; shift += 8)
        {
            hash = Mix(hash, (byte)(value >> shift));
        }

        return hash;
    }
}
