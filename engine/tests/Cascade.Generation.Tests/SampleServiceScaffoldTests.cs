using System.Security.Cryptography;
using Cascade.Generation.Samples;

namespace Cascade.Generation.Tests;

public class SampleServiceScaffoldTests
{
    // Must equal the hash asserted for the WebAssembly build in apps/web/tests/e2e/engine-bench.spec.ts.
    private const string ArchiveSha256 = "11e2aedf134d2c72a29d84c59f75fda57216c271c208953191155fd897a53f92";

    [Fact]
    public void Archive_hash_is_stable() =>
        Assert.Equal(ArchiveSha256, Convert.ToHexStringLower(SHA256.HashData(SampleServiceScaffold.CreateArchive(3))));

    [Fact]
    public void Template_renders_each_endpoint()
    {
        string program = SampleServiceScaffold.RenderFiles(2)[0].Content;

        Assert.Contains("app.MapPost(\"/api/orders/1\"", program, StringComparison.Ordinal);
        Assert.Contains("app.MapGet(\"/api/orders/2\"", program, StringComparison.Ordinal);
    }
}
