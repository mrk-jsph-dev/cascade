using Cascade.Planning.Package;
using Hop = Cascade.Planning.Package.ConnectionRoute.Hop;
using Point = Cascade.Planning.Package.ConnectionRoute.Point;
using Upright = Cascade.Planning.Package.ConnectionRoute.Upright;

namespace Cascade.Planning.Tests;

public sealed class ConnectionRouteTests
{
    private static readonly List<Point> Across = ConnectionRoute.Rounded([new Point(0, 100), new Point(400, 100)]);

    [Fact]
    public void AHorizontalLineHopsOverAVerticalOneAndNotTheOtherWayRound()
    {
        List<Point> down = ConnectionRoute.Rounded([new Point(200, 0), new Point(200, 200)]);

        Assert.Equal([new Hop(194, 206, 6)], ConnectionRoute.Hops(Across, 0, [.. ConnectionRoute.Uprights(down)]));
        Assert.Empty(ConnectionRoute.Hops(down, 0, [.. ConnectionRoute.Uprights(Across)]));
    }

    [Theory]
    [InlineData(101, 0)]
    [InlineData(102, 2)]
    [InlineData(104, 4)]
    [InlineData(200, 6)]
    public void AHopIsAsHighAsThereIsRoom(double bottom, double height)
    {
        List<Hop> hops = ConnectionRoute.Hops(Across, 0, [new Upright(200, 0, bottom)]);

        Assert.Equal(height, hops.Count == 0 ? 0 : hops[0].Height);
    }

    [Fact]
    public void LinesCloseTogetherShareAHopAndCardsStayClear()
    {
        List<Hop> hops = ConnectionRoute.Hops(Across, 0, [new Upright(208, 0, 200), new Upright(392, 0, 200), new Upright(200, 0, 200), new Upright(8, 0, 200)]);

        Assert.Equal([new Hop(194, 214, 6)], hops);
    }

    [Fact]
    public void ABentLineHasTheVerticalPieceBetweenItsCorners()
    {
        List<Point> bent = ConnectionRoute.Rounded([new Point(0, 0), new Point(100, 0), new Point(100, 120), new Point(200, 120)]);

        Assert.Equal([new Upright(100, 10, 110)], ConnectionRoute.Uprights(bent));
    }
}
