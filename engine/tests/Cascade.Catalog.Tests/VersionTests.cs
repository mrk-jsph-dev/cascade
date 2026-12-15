using Cascade.Catalog.Versions;

namespace Cascade.Catalog.Tests;

public sealed class VersionTests
{
    [Theory]
    [InlineData("10.0.16", "10.0.4", 1)]
    [InlineData("1.0.0-alpha", "1.0.0", -1)]
    [InlineData("1.0.0-alpha.2", "1.0.0-alpha.10", -1)]
    [InlineData("1.0.0-alpha", "1.0.0-alpha.1", -1)]
    [InlineData("1.0.0-1", "1.0.0-alpha", -1)]
    [InlineData("1.0", "1.0.0", 0)]
    [InlineData("1.0.0+build.5", "1.0.0", 0)]
    [InlineData("2.1.100", "2.1.99", 1)]
    public void Versions_compare_by_numeric_components_then_prerelease_labels(string left, string right, int expected)
    {
        Assert.Equal(expected, Math.Sign(SemanticVersion.Parse(left).CompareTo(SemanticVersion.Parse(right))));
    }

    [Theory]
    [InlineData("")]
    [InlineData("1")]
    [InlineData("1.x.0")]
    [InlineData("1.0.0-")]
    [InlineData("1.0.0-a..b")]
    [InlineData("1.0.0.0.0")]
    public void Malformed_versions_are_rejected(string text)
    {
        Assert.False(SemanticVersion.TryParse(text, out _));
    }

    [Theory]
    [InlineData("[10.0.15, 11.0.0)", "10.0.15", true)]
    [InlineData("[10.0.15, 11.0.0)", "11.0.0", false)]
    [InlineData("[10.0.15, 11.0.0)", "10.0.14", false)]
    [InlineData("(1.0, 2.0]", "1.0.0", false)]
    [InlineData("(1.0, 2.0]", "2.0.0", true)]
    [InlineData("10.0.16", "10.0.17", true)]
    [InlineData("[1.2.3]", "1.2.3", true)]
    [InlineData("[1.2.3]", "1.2.4", false)]
    [InlineData("(, 3.0)", "0.1.0", true)]
    public void Ranges_include_and_exclude_their_bounds(string range, string version, bool expected)
    {
        Assert.Equal(expected, VersionRange.Parse(range).Satisfies(SemanticVersion.Parse(version)));
    }

    [Theory]
    [InlineData("[2.0, 1.0]")]
    [InlineData("(1.0)")]
    [InlineData("[1.0, 1.0)")]
    [InlineData("1.*")]
    [InlineData("[1.0, 2.0, 3.0]")]
    public void Malformed_or_empty_ranges_are_rejected(string text)
    {
        Assert.False(VersionRange.TryParse(text, out _));
    }

    [Fact]
    public void Intersection_is_the_tighter_bound_on_each_side()
    {
        VersionRange? both = VersionRange.Parse("[10.0.15, 11.0.0)").Intersect(VersionRange.Parse("10.0.16"));

        Assert.NotNull(both);
        Assert.Equal("[10.0.16, 11.0.0)", both.ToString());
    }

    [Fact]
    public void Disjoint_ranges_have_no_intersection()
    {
        Assert.Null(VersionRange.Parse("[1.0, 2.0)").Intersect(VersionRange.Parse("[2.0, 3.0)")));
        Assert.Null(VersionRange.Parse("[1.2.3]").Intersect(VersionRange.Parse("1.3.0")));
    }
}
