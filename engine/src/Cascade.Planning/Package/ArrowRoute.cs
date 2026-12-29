namespace Cascade.Planning.Package;

/// <summary>
/// The points of an arrow attached to one or two boxes. A document stores the points of every arrow,
/// so this is needed only where an end moves in the image alone: to the card of a closed group. The
/// rules are the canvas's (<c>arrowRouting.ts</c>): attached ends sit at the middle of the facing sides,
/// with horizontal and vertical legs between them.
/// </summary>
internal static class ArrowRoute
{
    // Ends that miss each other by less than this are joined by one straight line.
    private const double NearlyStraight = 24;

    /// <summary>A box an arrow is attached to, and whether its outline touches its box only at the middle of each side.</summary>
    public readonly record struct Target(CardBox Box, bool Pointed)
    {
        public double CenterX => Box.X + (Box.Width / 2.0);

        public double CenterY => Box.Y + (Box.Height / 2.0);
    }

    private enum Side
    {
        Left,
        Right,
        Top,
        Bottom,
    }

    public static IReadOnlyList<CanvasPoint> Between(IReadOnlyList<CanvasPoint> points, Target? start, Target? end)
    {
        if (points.Count < 2)
        {
            return points;
        }

        return (start, end) switch
        {
            ({ } from, { } to) => Simplify(Join(from, to)),
            ({ } from, null) => Simplify(ToFreeEnd(from, points[^1])),
            (null, { } to) => Simplify([.. ToFreeEnd(to, points[0]).AsEnumerable().Reverse()]),
            _ => points,
        };
    }

    private static List<CanvasPoint> Join(Target from, Target to)
    {
        Side side = Facing(from.CenterX, from.CenterY, to.CenterX, to.CenterY, from.Box.Width + to.Box.Width, from.Box.Height + to.Box.Height);
        bool across = Across(side);
        CanvasPoint s = Point(from, side);
        CanvasPoint t = Point(to, Opposite(side));
        if (Math.Abs(across ? s.Y - t.Y : s.X - t.X) < NearlyStraight)
        {
            // The line meets a pointed outline at its tip and a straight side anywhere; two tips are joined directly.
            if (from.Pointed && to.Pointed)
            {
                return [s, t];
            }

            int at = across
                ? from.Pointed ? s.Y : to.Pointed ? t.Y : Round((s.Y + t.Y) / 2.0)
                : from.Pointed ? s.X : to.Pointed ? t.X : Round((s.X + t.X) / 2.0);
            return across ? [s with { Y = at }, t with { Y = at }] : [s with { X = at }, t with { X = at }];
        }

        if (across)
        {
            int middle = Round((s.X + t.X) / 2.0);
            return [s, s with { X = middle }, t with { X = middle }, t];
        }

        int halfway = Round((s.Y + t.Y) / 2.0);
        return [s, s with { Y = halfway }, t with { Y = halfway }, t];
    }

    private static List<CanvasPoint> ToFreeEnd(Target box, CanvasPoint free)
    {
        Side side = Toward(box, free);
        CanvasPoint s = Point(box, side);
        bool across = Across(side);
        CanvasPoint corner = across ? free with { Y = s.Y } : free with { X = s.X };
        return Math.Abs(across ? free.Y - s.Y : free.X - s.X) < NearlyStraight ? [s, corner] : [s, corner, free];
    }

    // The side the free end lies furthest beyond, so the line never runs back over the box.
    private static Side Toward(Target box, CanvasPoint free)
    {
        double beyondX = Math.Abs(free.X - box.CenterX) - (box.Box.Width / 2.0);
        double beyondY = Math.Abs(free.Y - box.CenterY) - (box.Box.Height / 2.0);
        if (beyondX <= 0 && beyondY <= 0)
        {
            return Facing(box.CenterX, box.CenterY, free.X, free.Y);
        }

        return beyondX >= beyondY
            ? free.X >= box.CenterX ? Side.Right : Side.Left
            : free.Y >= box.CenterY ? Side.Bottom : Side.Top;
    }

    // Two boxes face each other as seen along their diagonal, as with connections; the sizes are those of both together.
    private static Side Facing(double fromX, double fromY, double toX, double toY, double width = 1, double height = 1)
    {
        double dx = toX - fromX;
        double dy = toY - fromY;
        return Math.Abs(dx) * height >= Math.Abs(dy) * width
            ? dx >= 0 ? Side.Right : Side.Left
            : dy >= 0 ? Side.Bottom : Side.Top;
    }

    private static CanvasPoint Point(Target target, Side side) => side switch
    {
        Side.Left => new CanvasPoint { X = target.Box.X, Y = Round(target.CenterY) },
        Side.Right => new CanvasPoint { X = target.Box.Right, Y = Round(target.CenterY) },
        Side.Top => new CanvasPoint { X = Round(target.CenterX), Y = target.Box.Y },
        _ => new CanvasPoint { X = Round(target.CenterX), Y = target.Box.Bottom },
    };

    private static bool Across(Side side) => side is Side.Left or Side.Right;

    private static Side Opposite(Side side) => side switch
    {
        Side.Left => Side.Right,
        Side.Right => Side.Left,
        Side.Top => Side.Bottom,
        _ => Side.Top,
    };

    // Half goes up, as in the browser, where the canvas rounds the same numbers.
    private static int Round(double value) => (int)Math.Floor(value + 0.5);

    // Drops repeated points and the middle of three points on one straight line.
    private static List<CanvasPoint> Simplify(List<CanvasPoint> points)
    {
        var result = new List<CanvasPoint>();
        foreach (CanvasPoint point in points)
        {
            if (result.Count > 0 && result[^1] == point)
            {
                continue;
            }

            if (result.Count > 1 && ((result[^2].X == result[^1].X && result[^1].X == point.X) || (result[^2].Y == result[^1].Y && result[^1].Y == point.Y)))
            {
                result.RemoveAt(result.Count - 1);
            }

            result.Add(point);
        }

        return result;
    }
}
