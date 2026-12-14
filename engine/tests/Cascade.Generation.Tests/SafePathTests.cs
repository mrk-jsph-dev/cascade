using Cascade.Generation.Packaging;

namespace Cascade.Generation.Tests;

public class SafePathTests
{
    [Theory]
    [InlineData("src/OrderService/Program.cs")]
    [InlineData("docker-compose.yml")]
    [InlineData(".github/workflows/ci.yml")]
    public void Accepts_portable_relative_paths(string path) => SafePath.EnsureValid(path);

    [Theory]
    [InlineData("")]
    [InlineData("/etc/passwd")]
    [InlineData("../outside.txt")]
    [InlineData("src/../../outside.txt")]
    [InlineData("src//Program.cs")]
    [InlineData("src\\Program.cs")]
    [InlineData("C:/Windows/file")]
    [InlineData("src/CON.cs")]
    [InlineData("src/name.")]
    [InlineData("src/<script>.cs")]
    [InlineData("src/naïve.cs")]
    public void Rejects_unsafe_paths(string path) =>
        Assert.Throws<UnsafePathException>(() => SafePath.EnsureValid(path));

    [Fact]
    public void Rejects_overlong_paths() =>
        Assert.Throws<UnsafePathException>(() => SafePath.EnsureValid(new string('a', SafePath.MaxLength + 1)));
}
