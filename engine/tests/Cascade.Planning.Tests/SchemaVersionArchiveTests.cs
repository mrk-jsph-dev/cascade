using System.Security.Cryptography;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using Cascade.Model.Serialization;
using Cascade.Planning.Package;

namespace Cascade.Planning.Tests;

/// <summary>
/// Later schema versions changed only architecture.json in the archive of an existing design: version 5
/// its version number, and version 6 also how hosting is written. With the earlier form of that file
/// put back, each archive has the hash it had under that version.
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
    public void Only_the_design_data_differs_from_the_version_4_archive(string name, bool references, string version4Hash)
    {
        PlanPackage package = PlanPackageBuilder.Build(Fixtures.Load(name), new PlanOptions { IncludeInfrastructure = references, IncludePipeline = references });
        PlanFile json = Assert.Single(package.Files, f => f.Path == "architecture.json");
        string old = Earlier(json.Content, 4);
        Assert.NotEqual(json.Content, old);
        PlanPackage version4 = package with { Files = [.. package.Files.Select(f => f == json ? f with { Content = old } : f)] };

        Assert.Equal(version4Hash, Convert.ToHexStringLower(SHA256.HashData(PlanPackageBuilder.CreateArchive(version4))));
    }

    [Theory]
    [InlineData("simple-ready", false, "9a0e002ebe423c2ed63c948d19ac8407988ffb33e5c5f7352348490e7a976852")]
    [InlineData("delegated-only", false, "1b718767ad0cd25df547dd3e7243e3c7fc021ebddb44986d5c5d12d2cfb8297b")]
    [InlineData("draft-only", false, "c26c830c4c21f0ebc2b1ece665f5922c5e8cc1890a58eb2456dcbcc4fa0139d0")]
    [InlineData("complex", false, "1510bd0a8257d6f6c83add64f7b65b235bcb7b0ef51904332b8a580e1a7fa777")]
    [InlineData("delivery", false, "8ff4446dced44660b299a7a506a249a08b3ba22e731e69e5dbaded7618d1a4f6")]
    [InlineData("ai-assistant", false, "eb99db321effc510c4137237abeb17bcb328e29ea9c0f98d523ff79f6ec98518")]
    [InlineData("node-services", false, "0d953508361cc1dd5d09ff7650c43219deda7e8c3a33d84e17e148c8be7de133")]
    [InlineData("python-services", false, "20c20c32805da2b17bd8ace668aaa12555424da113bd56e18b17d23c4336f162")]
    [InlineData("java-services", false, "97287a328dafc6292b8e641d9880435faeda43a1fba53f3aa0f657805b195715")]
    [InlineData("shared-steps", false, "55cdf8fbab4d5861b008223d09dc208badff455c421089527db3101a2ecb2e6e")]
    [InlineData("aws-services", false, "b40a24ea16ae0d5b9357bf0c18d747c7608b41ea21fe5135bd30a70c1eb06870")]
    [InlineData("gcp-services", false, "49d46e8d9eb67750a8bf13ba01d1da3988d387eb0eada0f78849a76e6ea313d7")]
    [InlineData("delivery", true, "3bb15a818ef4b2676f6eb30a4aa66dc4ba373b5240867a00234c1e0d1ca4e243")]
    [InlineData("node-services", true, "277992edc2c7d955381131a42fb3c99c4072acc6f3ecce7b04710cfd4bbe8d78")]
    [InlineData("python-services", true, "2c65d248b729fb02d61fb94e060b71a0054d2bb1fa54195939f59d847b2914ef")]
    [InlineData("java-services", true, "d11ff0ecc06ecef5b983175ed7ea1449a390a9a8d000b657d3177525344993e6")]
    [InlineData("shared-steps", true, "68497c09d533834dc9af0bc304fba15e1b20a4dedb0f463d1877ba3bedee4dc7")]
    [InlineData("aws-services", true, "fbd22de3ae2ab07f4feb514467468bb351858cf423af2ebd27ad93dd2619822b")]
    [InlineData("gcp-services", true, "a6c8edcb91458583d0188b2b8e4fcc17e06f464d8c62303de9f8e645b704edaa")]
    public void Only_the_design_data_differs_from_the_version_5_archive(string name, bool references, string version5Hash)
    {
        PlanPackage package = PlanPackageBuilder.Build(Fixtures.Load(name), new PlanOptions { IncludeInfrastructure = references, IncludePipeline = references });
        PlanPackage version5 = package with { Files = [.. package.Files.Select(f => f.Path == "architecture.json" ? f with { Content = Earlier(f.Content, 5) } : f)] };

        Assert.Equal(version5Hash, Convert.ToHexStringLower(SHA256.HashData(PlanPackageBuilder.CreateArchive(version5))));
    }

    private static readonly JsonSerializerOptions Format = new() { WriteIndented = true, NewLine = "\n", Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };

    private static string Earlier(string current, int version)
    {
        JsonObject document = JsonNode.Parse(current)!.AsObject();
        document["schemaVersion"] = version;
        JsonObject delivery = document["design"]!["delivery"]!.AsObject();
        var resources = new JsonArray();
        foreach (JsonNode? service in delivery["services"]!.AsArray())
        {
            var resource = new JsonObject { ["nodeId"] = Assert.Single(service!["nodeIds"]!.AsArray())!.DeepClone() };
            foreach (string property in (string[])["mappingId", "decision", "scaling", "ingress"])
            {
                if (service[property] is { } value)
                {
                    resource[property] = value.DeepClone();
                }
            }

            resources.Add(resource);
        }

        Assert.Empty(delivery["connections"]!.AsArray());
        int at = delivery.IndexOf("services");
        delivery.Remove("services");
        delivery.Remove("connections");
        delivery.Insert(at, "resources", resources);
        return EcmaScriptEscaping.Normalize(document.ToJsonString(Format)) + "\n";
    }
}
