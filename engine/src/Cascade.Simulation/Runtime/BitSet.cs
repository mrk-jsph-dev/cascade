namespace Cascade.Simulation.Runtime;

/// <summary>Growable set of non-negative integers backed by 64-bit words.</summary>
internal sealed class BitSet
{
    private ulong[] _words = new ulong[16];

    public bool Contains(int value) =>
        (value >> 6) < _words.Length && (_words[value >> 6] & (1UL << (value & 63))) != 0;

    public void Add(int value)
    {
        int word = value >> 6;
        if (word >= _words.Length)
        {
            Array.Resize(ref _words, Math.Max(_words.Length * 2, word + 1));
        }

        _words[word] |= 1UL << (value & 63);
    }
}
