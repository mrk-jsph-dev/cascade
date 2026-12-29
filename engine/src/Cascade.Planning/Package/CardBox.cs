namespace Cascade.Planning.Package;

/// <summary>Where a card is drawn: its top left corner, its size and its place in the drawing order.</summary>
internal readonly record struct CardBox(int X, int Y, int Width, int Height, int Layer = 0)
{
    // The schema's ranges. Clamping keeps every sum below int overflow (and the drawing width
    // positive) for documents that reach the CLI without schema validation.
    public const int MaxCoordinate = 100_000;
    public const int StandardWidth = 240;
    public const int StandardHeight = 72;

    public int Right => X + Width;

    public int Bottom => Y + Height;

    /// <summary>The box of a stored position; a card without a size of its own has the standard one.</summary>
    public static CardBox Of(int x, int y, int? width, int? height, int? layer) => new(
        Math.Clamp(x, -MaxCoordinate, MaxCoordinate),
        Math.Clamp(y, -MaxCoordinate, MaxCoordinate),
        Math.Clamp(width ?? StandardWidth, 120, 2000),
        Math.Clamp(height ?? StandardHeight, 48, 2000),
        layer ?? 0);
}
