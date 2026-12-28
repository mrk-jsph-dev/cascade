using System.Security.Cryptography;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using Cascade.Model.Serialization;
using Cascade.Planning.Package;

namespace Cascade.Planning.Tests;

/// <summary>
/// Later schema versions changed only architecture.json in the archive of an existing design: version 5
/// its version number, version 6 also how hosting is written, and version 7 only the number again. With the earlier form of that file
/// put back, each archive has the hash it had under that version. So do the lines of a plan that were
/// corrected since, which are listed here and are the only other difference.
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

        Assert.Equal(version4Hash, Convert.ToHexStringLower(SHA256.HashData(PlanPackageBuilder.CreateArchive(AsReleased(version4)))));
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
    public void Only_the_design_data_differs_from_the_version_5_archive(string name, bool references, string version5Hash)
    {
        PlanPackage package = PlanPackageBuilder.Build(Fixtures.Load(name), new PlanOptions { IncludeInfrastructure = references, IncludePipeline = references });
        PlanPackage version5 = package with { Files = [.. package.Files.Select(f => f.Path == "architecture.json" ? f with { Content = Earlier(f.Content, 5) } : f)] };

        Assert.Equal(version5Hash, Convert.ToHexStringLower(SHA256.HashData(PlanPackageBuilder.CreateArchive(AsReleased(version5)))));
    }

    // A deploy stage of these designs has no step that deploys, so they no longer get a workflow file.
    // Everything else they had is unchanged.
    [Theory]
    [InlineData("aws-services", "bde5e34251a3e0f74b6c49d2a75c28f60f3bce3b89a8dd0847937e3a37942a79")]
    [InlineData("gcp-services", "5e9404cb18891c3dc92db641b544212fddea749f257814c68429c625b561a623")]
    [InlineData("terraform-aws", "6104d32a2b67f720d664f59bdb5f8bb8e1addbc611c71e2374555aaec814e4ec")]
    [InlineData("terraform-gcp", "6cf362a5fcae24c6e768f7140516d665122b2bd77875dda96a3d92776236979c")]
    [InlineData("terraform-names-aws", "48bf7380a4f601a6eab2b94209270d8dbdd6641953ca77a25f8c823ab486844f")]
    [InlineData("terraform-names-gcp", "f32507a4887652494457bd078f609f4a2eb70a53bdbf1fa1832112ae2eb3e862")]
    public void A_design_without_a_step_that_deploys_loses_only_its_workflow(string name, string withoutWorkflow)
    {
        PlanPackage package = PlanPackageBuilder.Build(Fixtures.Load(name), new PlanOptions { IncludeInfrastructure = true, IncludePipeline = true, IncludeTerraform = true });

        Assert.Equal("Add a step that deploys to Deploy to Development.", package.Readiness.Artifacts[1].Reason);
        Assert.Equal(withoutWorkflow, Convert.ToHexStringLower(SHA256.HashData(PlanPackageBuilder.CreateArchive(AsReleased(package)))));
    }

    // Every other fixture that can be exported, with every reference file it offers.
    [Theory]
    [InlineData("ai-assistant", false, "d7b04ea3220c1ed389d652cf0f00df9592bf4ec87ad05c37df0b227d7b0b14e1")]
    [InlineData("aws-services", false, "73765a2a24b256611751c4c8f6af85b185964fd57a5d2ef6ac8e7dd4d2d414d1")]
    [InlineData("cloud-azure", false, "dc7e5ed05e9022ff3fdbe514c648477a1963f4ed48e65be2d7f967f2b20cd56e")]
    [InlineData("cloud-azure", true, "14287e71db86b075b5907c5859a0220dd275545e51fa4bc5d2d1936035eb9aa9")]
    [InlineData("complex", false, "4ac7c93588aeb7d4626486960e711ba2bddb5cde376fff4b95219487cfc3dafd")]
    [InlineData("configured", false, "a6c13233e4fc0110cd48069d7ca91010a34600ede233457eca2279ea4869bb3c")]
    [InlineData("delegated-only", false, "a56601f49bff4f3bdbf10fcb7553c6f09f4a08ecb4fcd2278b4e195e80d51288")]
    [InlineData("delivery-open", false, "f6cdee0888a13635748889c40d5572d18e4f9ec6993c04dc3f419b3bdbbe1254")]
    [InlineData("delivery", false, "2a640f915e11ef42e5c978c3bfb378fcf905bc653f998dc7dec972435f5f1099")]
    [InlineData("delivery", true, "f4724f2c98b8cccb3981f26817a203b6e702a2d713c0109ae32b13c3f4d0a599")]
    [InlineData("draft-only", false, "5cedbc0a827a723aa2ef61fda24a7d49117050e401c62a1e8ce3d07b5796d89b")]
    [InlineData("empty", false, "c2953146a079dca21389f39c87aa16425876109e0cdb0f25600399455e26018b")]
    [InlineData("gcp-services", false, "f56ecfd7cddc4613699e879c8f380e77dcbf45d1edd6cc91e9bb1070f414c7e9")]
    [InlineData("java-services", false, "1e6e18502733fdcf12a86b15bcaf2e00f39edc36570429ad956706b174a36ce6")]
    [InlineData("java-services", true, "e52f71fcc04b715d8f6eeab26b5ac199ac21e6f570b9218452d5504f80dbd772")]
    [InlineData("node-services", false, "b95f371aa62e187ded1fc21102db6098cb5e8f7c0e4d48cb74670e9fee55b798")]
    [InlineData("node-services", true, "0dc3d687d0036629ba4f61512522463ba8a2e49823579677d4c65f2243a96371")]
    [InlineData("open-scopes", false, "ff00634ee3669eb3a8c95db49d17b83a585407994bce26f113ea7090e6f89ee7")]
    [InlineData("python-services", false, "e16304e3c87707108a70066a3c77ad6bf9331487c9128542fc56a2d2297119dd")]
    [InlineData("python-services", true, "35420021658107b242f74a528fe9055d1bc32eaeec71fe2ecfc29c1375414dce")]
    [InlineData("shared-steps", false, "cc8fefdc5c325fab48236501837e500f540d07f8052ff9611c5f5ee187a8665d")]
    [InlineData("shared-steps", true, "0906721df434bf9ee027e69a7ed2dd23067a1a9d0dec49b399fe23cf1dc34bf9")]
    [InlineData("simple-ready", false, "b739195b0520b398d53b4781315ae979297819309c11f489c92da7d25f4144c9")]
    [InlineData("style-null", false, "ed87056dc9e758ff4a52f8d84e82162e399f66e92b3ee9eb119302794fa2b9e2")]
    [InlineData("edge-names", false, "06720c329522235609309f44b76fadbed0340e7761a2335cc78ebffc28d3e965")]
    [InlineData("edge-names", true, "4efe58737e54ad98ca600a97977029f4bf6dad3bc87ad3dbecc0d2ce1913d680")]
    [InlineData("terraform-aws", false, "f0bc6827fb05626983c990c8c85b8be6ca2a838c94d6920326a3c384b71cb878")]
    [InlineData("terraform-azure", false, "af9a9034b6ad06e50564734c455bd31d7d53c53b761cdd373b3fb3922d3936b9")]
    [InlineData("terraform-azure", true, "1d065215c924e4d7c5c8a6b228cd8ef6aadfd135438f727b34d70a27b349b539")]
    [InlineData("terraform-gcp", false, "b651b500202d9032ce1d76627c9af15471621b41f4ac281cd485493e37e94982")]
    [InlineData("terraform-names-aws", false, "bb5835f7c59a00bbd704e8c5cf7d8a4870b320b2c2ac33720a0aa1eee276324f")]
    [InlineData("terraform-names-azure", false, "31f545dcc0f5e0cbff3b154ff01bea1301e50ed870821df477616eb5d558f747")]
    [InlineData("terraform-names-azure", true, "8f6eeba5dd14b5e72f6d51d03e1906700a1bfe9b13690a97a308f810bc27fb63")]
    [InlineData("terraform-names-gcp", false, "ac696b12fc5ef9a5072f3a29bef1e0b1a30676f0edb59754ed2478f209c5f51d")]
    [InlineData("topics", false, "2d8accff2f5e826c0b98d44627cd31e0893bc114016eb2cbf5566da7c47f872f")]
    [InlineData("topics", true, "16fb7f714bb883aaf2692965b3f814662fee169bdc41f2d99862b64a955e50f4")]
    public void Only_the_version_number_differs_from_the_version_6_archive(string name, bool references, string version6Hash)
    {
        PlanPackage package = PlanPackageBuilder.Build(Fixtures.Load(name), new PlanOptions { IncludeInfrastructure = references, IncludePipeline = references, IncludeTerraform = references });
        PlanFile json = Assert.Single(package.Files, f => f.Path == "architecture.json");
        string old = json.Content.Replace("\"schemaVersion\": 7,", "\"schemaVersion\": 6,", StringComparison.Ordinal);
        Assert.NotEqual(json.Content, old);
        PlanPackage version6 = package with { Files = [.. package.Files.Select(f => f == json ? f with { Content = old } : f)] };

        Assert.Equal(version6Hash, Convert.ToHexStringLower(SHA256.HashData(PlanPackageBuilder.CreateArchive(AsReleased(version6)))));
    }

    // What a line says now, and what it said before it was corrected.
    private static readonly (string Now, string Before)[] Corrected =
    [
        ("dotnet restore -p:NuGetAudit=true -p:NuGetAuditMode=all -p:NuGetAuditLevel=low \"-p:WarningsAsErrors=NU1900%3BNU1901%3BNU1902%3BNU1903%3BNU1904\"", "dotnet package list --vulnerable --include-transitive"),
        ("A managed vector search engine that uses Google's ScaNN algorithm. [Source](https://docs.cloud.google.com/gemini-enterprise-agent-platform/build/vector-search/overview), checked 2026-12-28.",
            "A managed index for approximate nearest neighbor search. The data itself is stored elsewhere. [Source](https://docs.cloud.google.com/gemini-enterprise-agent-platform/build/vector-search/overview), checked 2026-12-25."),
        ("Object storage for any amount of data, such as website files, backups and archives. [Source](https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html), checked 2026-12-28.",
            "Object storage for files and other unstructured data. [Source](https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html), checked 2026-12-25."),
        ("A function called over HTTP can run for up to 60 minutes. An event-driven function created with the Cloud Functions v2 API can run for up to 9 minutes. [Source](https://docs.cloud.google.com/run/docs/functions/comparison), checked 2026-12-28.",
            "A function called over HTTP can run for up to 60 minutes, and one started by an event for up to 9 minutes. [Source](https://docs.cloud.google.com/run/docs/functions/comparison), checked 2026-12-25."),
        ("For background work that pulls its messages; it has no load-balanced endpoint or URL. You set the number of copies yourself, and it needs at least one. [Source](https://docs.cloud.google.com/run/docs/overview/what-is-cloud-run), checked 2026-12-28.",
            "For background work that pulls its messages; it has no public endpoint. You set the number of copies yourself. Scaling by CPU use is in preview and needs at least one copy. [Source](https://docs.cloud.google.com/run/docs/configuring/workerpools/cpu-autoscaling), checked 2026-12-25."),
        ("Optimized for static and single-page web apps, which it serves from a global content delivery network. [Source](https://firebase.google.com/docs/hosting), checked 2026-12-28.",
            "Best for static and single-page web apps, which it serves from a global content delivery network. [Source](https://firebase.google.com/docs/hosting), checked 2026-12-25."),
        ("Supports Valkey 7.2, 8.0, 9.0 and 9.1. [Source](https://docs.cloud.google.com/memorystore/docs/valkey/supported-versions), checked 2026-12-28.",
            "Supports Valkey 7.2 to 9.1. [Source](https://docs.cloud.google.com/memorystore/docs/valkey/supported-versions), checked 2026-12-25."),
        ("It has its own API, so check that your message client supports it. By default it delivers each message at least once, in no fixed order. [Source](https://docs.cloud.google.com/pubsub/docs/subscription-overview), checked 2026-12-28.",
            "It has its own API, so RabbitMQ clients do not work with it. By default it delivers each message at least once, in no fixed order. [Source](https://docs.cloud.google.com/pubsub/docs/subscription-overview), checked 2026-12-25."),
        // A mobile app is no longer listed as a component without a service.
        (" (Article Index).\n", " (Article Index).\n- Components without a chosen service: Mobile App.\n"),
        // A long name on a service's or a stage's card takes two lines instead of being cut.
        ("<text x=\"705\" y=\"343.9\" font-family=\"Inter, sans-serif\" font-size=\"14\" font-weight=\"600\" fill=\"#202923\">Mail provider we <tspan x=\"705\" dy=\"18\">already pay for</tspan></text>\n  <text x=\"705\" y=\"378.2\"",
            "<text x=\"705\" y=\"352.9\" font-family=\"Inter, sans-serif\" font-size=\"14\" font-weight=\"600\" fill=\"#202923\">Mail provider we alre…</text>\n  <text x=\"705\" y=\"370.2\""),
    ];

    private static PlanPackage AsReleased(PlanPackage package) => package with
    {
        Files = [.. package.Files.Select(f => f with { Content = Corrected.Aggregate(f.Content, (text, line) => text.Replace(line.Now, line.Before, StringComparison.Ordinal)) })],
    };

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
