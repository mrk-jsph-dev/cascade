namespace Cascade.Planning.Package;

/// <summary>
/// Where the diagram draws connections and their labels. These are the canvas's rules, so an exported
/// diagram shows the same lines and labels: the sides a connection uses and the label placement follow
/// the web app (<c>projection.ts</c>, <c>edgeLabel.ts</c>), and the route follows the smooth-step path
/// of its canvas library with a 20 px gap and 10 px corners. A browser test compares the two.
/// </summary>
internal static class ConnectionRoute
{
    public readonly record struct Point(double X, double Y);

    /// <summary>A label to place: its connection, its text and the line it belongs to.</summary>
    public sealed record Label(string Id, string Text, IReadOnlyList<Point> Vertices);

    /// <summary>A straight vertical piece of a line.</summary>
    public readonly record struct Upright(double X, double Top, double Bottom);

    /// <summary>A stretch of a horizontal piece that passes over what it crosses, from its left end to its right end.</summary>
    public readonly record struct Hop(double From, double To, double Height);

    private readonly record struct Run(bool Horizontal, Point From, Point To)
    {
        public double Length => Math.Abs(To.X - From.X) + Math.Abs(To.Y - From.Y);

        public Point At(double t) => new(From.X + ((To.X - From.X) * t), From.Y + ((To.Y - From.Y) * t));

        public bool Contains(Point p) =>
            Math.Min(From.X, To.X) - 0.5 <= p.X && p.X <= Math.Max(From.X, To.X) + 0.5
            && Math.Min(From.Y, To.Y) - 0.5 <= p.Y && p.Y <= Math.Max(From.Y, To.Y) + 0.5;
    }

    private const double Gap = 20;
    private const double CornerRadius = 10;

    // The height of a hop, the least room worth one, and what stays free next to a card.
    private const double HopHeight = 6;
    private const double LeastHop = 2;
    private const double HopFreeEnd = 8;

    // A horizontal run shorter than this is too short to carry a label.
    private const double MinLabelRun = 32;

    // Runs closer in length than this are a tie, as on the canvas, whose measured cards are a little off.
    private const double SameLength = 0.5;

    /// <summary>The corners of the line between two cards, from the side that faces the target to the side that faces the source.</summary>
    public static List<Point> Between(CardBox from, CardBox to)
    {
        // Twice the distance between the centers, so that odd sizes need no fractions; the canvas
        // compares the same numbers.
        long dx = (2L * to.X) + to.Width - (2L * from.X) - from.Width;
        long dy = (2L * to.Y) + to.Height - (2L * from.Y) - from.Height;
        bool sideways = Math.Abs(dx) * (from.Height + to.Height) >= Math.Abs(dy) * (from.Width + to.Width);
        int direction = (sideways ? dx : dy) >= 0 ? 1 : -1;
        Point source = Side(from, sideways, direction);
        Point target = Side(to, sideways, -direction);
        if (sideways ? source.Y == target.Y : source.X == target.X)
        {
            return [source, target];
        }

        Point leave = sideways ? source with { X = source.X + (Gap * direction) } : source with { Y = source.Y + (Gap * direction) };
        Point enter = sideways ? target with { X = target.X - (Gap * direction) } : target with { Y = target.Y - (Gap * direction) };
        double middleX = (leave.X + enter.X) / 2;
        double middleY = (leave.Y + enter.Y) / 2;

        // With room between the cards the line turns once, halfway. When they are too close for both
        // gaps, it goes around: out, across between the two rows (or columns), and back in.
        bool room = ((sideways ? leave.X < enter.X : leave.Y < enter.Y) ? 1 : -1) == direction;
        Point[] turns = sideways == room
            ? [new(middleX, leave.Y), new(middleX, enter.Y)]
            : [new(leave.X, middleY), new(enter.X, middleY)];

        var points = new List<Point>();
        foreach (Point point in (Point[])[source, leave, .. turns, enter, target])
        {
            if (points.Count >= 2 && OnTheWay(points[^2], points[^1], point))
            {
                points.RemoveAt(points.Count - 1);
            }

            points.Add(point);
        }

        return points;

        static Point Side(CardBox card, bool horizontal, int facing) => horizontal
            ? new(facing > 0 ? card.Right : card.X, card.Y + (card.Height / 2.0))
            : new(card.X + (card.Width / 2.0), facing > 0 ? card.Bottom : card.Y);
    }

    private static bool OnTheWay(Point a, Point b, Point c) =>
        (a.X == b.X && b.X == c.X && (b.Y - a.Y) * (c.Y - b.Y) >= 0) || (a.Y == b.Y && b.Y == c.Y && (b.X - a.X) * (c.X - b.X) >= 0);

    /// <summary>
    /// The points of the line with each corner rounded: where the curve starts, the corner it bends
    /// around and where it ends. The curve is smaller where a leg is shorter than two radii.
    /// </summary>
    public static List<Point> Rounded(IReadOnlyList<Point> corners)
    {
        var points = new List<Point> { corners[0] };
        for (int i = 1; i < corners.Count - 1; i++)
        {
            Point corner = corners[i];
            double radius = Math.Min(CornerRadius, Math.Min(Distance(corners[i - 1], corner), Distance(corner, corners[i + 1])) / 2);
            points.Add(Toward(corner, corners[i - 1], radius));
            points.Add(corner);
            points.Add(Toward(corner, corners[i + 1], radius));
        }

        points.Add(corners[^1]);
        return points;
    }

    /// <summary>The vertical pieces of a line that <see cref="Rounded"/> made, for the lines that cross it.</summary>
    public static IEnumerable<Upright> Uprights(IReadOnlyList<Point> rounded)
    {
        for (int i = 0; i + 1 < rounded.Count; i += 3)
        {
            (Point from, Point to) = (rounded[i], rounded[i + 1]);
            if (Math.Abs(from.X - to.X) < 0.5 && Math.Abs(from.Y - to.Y) >= 0.5)
            {
                yield return new Upright(to.X, Math.Min(from.Y, to.Y), Math.Max(from.Y, to.Y));
            }
        }
    }

    /// <summary>
    /// Where the straight piece from <c>rounded[index]</c> to the next point hops over the lines it
    /// crosses, from left to right. Only a horizontal piece hops, so of two lines that cross one does. A
    /// hop is as high as there is room around the crossing, and lines close together share one.
    /// </summary>
    public static List<Hop> Hops(IReadOnlyList<Point> rounded, int index, IReadOnlyList<Upright> others)
    {
        (Point from, Point to) = (rounded[index], rounded[index + 1]);
        var hops = new List<Hop>();
        if (Math.Abs(from.Y - to.Y) >= 0.5)
        {
            return hops;
        }

        bool right = to.X > from.X;
        (bool first, bool last) = (index == 0, index + 2 == rounded.Count);
        double start = Math.Min(from.X, to.X) + ((right ? first : last) ? HopFreeEnd : 0);
        double end = Math.Max(from.X, to.X) - ((right ? last : first) ? HopFreeEnd : 0);
        foreach ((double x, double height) in others
            .Select(u => (u.X, Height: Math.Min(HopHeight, Math.Min(Math.Min(u.X - start, end - u.X), Math.Min(to.Y - u.Top, u.Bottom - to.Y)))))
            .Where(hop => hop.Height >= LeastHop)
            .OrderBy(hop => hop.X).ThenBy(hop => hop.Height))
        {
            if (hops.Count > 0 && x - height <= hops[^1].To)
            {
                hops[^1] = new Hop(hops[^1].From, Math.Max(hops[^1].To, x + height), Math.Max(hops[^1].Height, height));
            }
            else
            {
                hops.Add(new Hop(x - height, x + height, height));
            }
        }

        return hops;
    }

    private static double Distance(Point a, Point b) => Math.Sqrt(((b.X - a.X) * (b.X - a.X)) + ((b.Y - a.Y) * (b.Y - a.Y)));

    private static Point Toward(Point from, Point to, double length)
    {
        double distance = Distance(from, to);
        return distance == 0 ? from : new(from.X + ((to.X - from.X) / distance * length), from.Y + ((to.Y - from.Y) / distance * length));
    }

    // The straight horizontal and vertical pieces between consecutive points.
    private static IEnumerable<Run> Pieces(IReadOnlyList<Point> points)
    {
        for (int i = 1; i < points.Count; i++)
        {
            double dx = Math.Abs(points[i].X - points[i - 1].X);
            double dy = Math.Abs(points[i].Y - points[i - 1].Y);
            if ((dx < 0.5) != (dy < 0.5))
            {
                yield return new Run(dy < 0.5, points[i - 1], points[i]);
            }
        }
    }

    /// <summary>
    /// The middle of the longest horizontal run (on a tie the later one), or of the longest vertical
    /// run when every horizontal run is shorter than 32 px; with neither, the middle of the longest
    /// segment.
    /// </summary>
    public static Point Anchor(IReadOnlyList<Point> points)
    {
        var runs = new List<Run>();
        foreach (Run piece in Pieces(points))
        {
            if (runs.Count > 0 && runs[^1].Horizontal == piece.Horizontal && Math.Abs(runs[^1].To.X - piece.From.X) < 0.5 && Math.Abs(runs[^1].To.Y - piece.From.Y) < 0.5)
            {
                runs[^1] = runs[^1] with { To = piece.To };
            }
            else
            {
                runs.Add(piece);
            }
        }

        Run? across = Longest(true);
        Run? upDown = Longest(false);
        if ((across is { } a && (a.Length >= MinLabelRun || upDown is null) ? across : upDown) is { } chosen)
        {
            return chosen.At(0.5);
        }

        int best = 0;
        for (int i = 1; i < points.Count - 1; i++)
        {
            if (Distance(points[i], points[i + 1]) > Distance(points[best], points[best + 1]))
            {
                best = i;
            }
        }

        return new((points[best].X + points[best + 1].X) / 2, (points[best].Y + points[best + 1].Y) / 2);

        Run? Longest(bool horizontal)
        {
            Run? longest = null;
            foreach (Run run in runs.Where(r => r.Horizontal == horizontal))
            {
                if (longest is null || run.Length > longest.Value.Length - SameLength)
                {
                    longest = run;
                }
            }

            return longest;
        }
    }

    // Where a label may go, best first: its anchor, the quarter points of every piece long enough for
    // a label (the anchor's piece first, then by length), then the other pieces' midpoints.
    private static List<Point> Candidates(IReadOnlyList<Point> points)
    {
        Point anchor = Anchor(points);
        Run[] pieces = [.. Pieces(points).OrderByDescending(p => p.Contains(anchor)).ThenByDescending(p => p.Length)];
        return
        [
            anchor,
            .. pieces.Where(p => p.Length >= MinLabelRun).SelectMany(p => (Point[])[p.At(0.25), p.At(0.75)]),
            .. pieces.Skip(1).Select(p => p.At(0.5)),
        ];
    }

    /// <summary>
    /// Places labels so that none overlap. They are placed in id order, each at its first free spot
    /// along its own line, or its best spot when none is free. Two connections that say the same
    /// thing at the same point share one label, so the second is left out of the result.
    /// </summary>
    public static Dictionary<string, Point> Place(IEnumerable<Label> labels)
    {
        const double Margin = 4;
        const double Height = 20;
        var placed = new List<(string Text, Point At, Point Best, double Width)>();
        var result = new Dictionary<string, Point>(StringComparer.Ordinal);
        foreach (Label label in labels.OrderBy(l => l.Id, StringComparer.Ordinal))
        {
            List<Point> candidates = Candidates(label.Vertices);
            Point best = candidates[0];
            if (placed.Any(p => p.Text == label.Text && Math.Abs(p.Best.X - best.X) < 1 && Math.Abs(p.Best.Y - best.Y) < 1))
            {
                continue;
            }

            double width = (label.Text.Length * 6) + 20;
            int free = candidates.FindIndex(c => placed.All(p =>
                Math.Abs(p.At.X - c.X) * 2 >= p.Width + width + (Margin * 2) || Math.Abs(p.At.Y - c.Y) * 2 >= (Height * 2) + (Margin * 2)));
            Point point = candidates[Math.Max(free, 0)];
            placed.Add((label.Text, point, best, width));
            result[label.Id] = point;
        }

        return result;
    }
}
