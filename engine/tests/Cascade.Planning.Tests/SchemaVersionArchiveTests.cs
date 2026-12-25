using System.Security.Cryptography;
using Cascade.Planning.Package;

namespace Cascade.Planning.Tests;

/// <summary>
/// Schema version 5 changed one line of a plan archive, the version in architecture.json. With that
/// line put back, each archive has the hash it had under version 4.
/// </summary>
public sealed class SchemaVersionArchiveTests
{
    [Theory]
    [InlineData("simple-ready", false, "180d016b1fc85d3ac360e95c56eb9b7ab5c2b1ce60e4700994c7cd36277d64b5")]
    [InlineData("delegated-only", false, "0709c9519c32ac7c843574883223d819280b5f4eb21beca6643d1098cd522dd4")]
    [InlineData("draft-only", false, "ede67fc93be79c1e01dac76ca965f8542f42539bd70190f212015cea6b4d7e5c")]
    [InlineData("complex", false, "86b6d66164e53c064c5a851600f1e1db62551f8db3194e47650195b6a48a28b7")]
    [InlineData("delivery", false, "8a0ccb06a1d0c78efb2d3180288310d3c9d644ffb0b97837776fe77eff34c113")]
    [InlineData("ai-assistant", false, "7ecc63999548a615be9b0b5d4a053303444492f26d27cf6ca10cb2dda331c862")]
    [InlineData("node-services", false, "05097c34fb3017694b94e4c87e468e7e45a18585f6b193319f5afd3c25657ddd")]
    [InlineData("delivery", true, "e82702a87ddcff69d1f440bdd59a2defe6bf872021cd08ead871589f131169af")]
    [InlineData("node-services", true, "3b6f8cf72cf1ba486af6bb276edb54d9688997bcf5fc75f04de192b7d7cb2343")]
    public void Only_the_version_line_differs_from_the_version_4_archive(string name, bool references, string version4Hash)
    {
        PlanPackage package = PlanPackageBuilder.Build(Fixtures.Load(name), new PlanOptions { IncludeInfrastructure = references, IncludePipeline = references });
        PlanFile json = Assert.Single(package.Files, f => f.Path == "architecture.json");
        string old = json.Content.Replace("\"schemaVersion\": 5,", "\"schemaVersion\": 4,", StringComparison.Ordinal);
        Assert.NotEqual(json.Content, old);
        PlanPackage version4 = package with { Files = [.. package.Files.Select(f => f == json ? f with { Content = old } : f)] };

        Assert.Equal(version4Hash, Convert.ToHexStringLower(SHA256.HashData(PlanPackageBuilder.CreateArchive(version4))));
    }
}
