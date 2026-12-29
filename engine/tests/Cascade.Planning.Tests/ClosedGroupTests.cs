using System.Text.Json.Nodes;
using System.Xml.Linq;
using Cascade.Planning.Package;

namespace Cascade.Planning.Tests;

/// <summary>
/// Groups shown as one card. Closing one changes how its page looks and nothing about the design, so a
/// plan is the same either way, and an image of the page shows the card.
/// </summary>
public sealed class ClosedGroupTests
{
    private static readonly XNamespace Svg = "http://www.w3.org/2000/svg";

    private static PlanPackage Plan(CascadeDocument document)
    {
        PlanPackage package = PlanPackageBuilder.Build(document);
        Assert.True(package.Readiness.Exportable, package.Readiness.BlockedReason);
        return package;
    }

    private static string Text(PlanPackage package, string path) => package.Files.Single(f => f.Path == path).Content;

    // The orders service and its database in one group, the gateway beside it, and an arrow from a box to
    // the group. `closed` names what is shown as one card.
    private static CascadeDocument Grouped(string? closed = null) => Fixtures.Mutate("simple-ready", json =>
    {
        json["groups"]!.AsArray().Add(JsonNode.Parse("""{"id":"g-orders","name":"Ordering | core"}"""));
        foreach (JsonNode? node in json["nodes"]!.AsArray().Where(n => (string)n!["id"]! is "n-orders" or "n-orders-db"))
        {
            node!["groupId"] = "g-orders";
        }

        json["pages"] = JsonNode.Parse("""
            [{"id":"all","name":"Everything",
              "layout":{
                "nodes":[{"nodeId":"n-orders","x":400,"y":0},{"nodeId":"n-orders-db","x":400,"y":200},{"nodeId":"n-gateway","x":0,"y":0}],
                "groups":[{"groupId":"g-orders","x":376,"y":-28,"width":288,"height":324}],"viewport":{"x":0,"y":0,"zoom":1}},
              "annotations":[
                {"id":"a-box","shape":"rectangle","x":900,"y":80,"width":160,"height":80,"text":"Partner","includeInPlan":true},
                {"id":"a-1","shape":"arrow","points":[{"x":900,"y":127},{"x":664,"y":127}],"start":{"kind":"shape","id":"a-box"},"end":{"kind":"group","id":"g-orders"},"text":"sends files"}]}]
            """);
        JsonObject layout = json["pages"]![0]!["layout"]!.AsObject();
        if (closed == "group")
        {
            layout["groups"]![0]!["collapsed"] = true;

            // Where the canvas draws the end while the group is closed.
            json["pages"]![0]!["annotations"]![1]!["points"] = JsonNode.Parse("""[{"x":900,"y":120},{"x":640,"y":136}]""");
        }
        else if (closed == "page")
        {
            layout["collapsed"] = true;
        }
    });

    [Theory]
    [InlineData("group")]
    [InlineData("page")]
    public void Closing_a_group_leaves_the_plan_as_it_was(string closed)
    {
        PlanPackage open = Plan(Grouped());
        PlanPackage folded = Plan(Grouped(closed));

        Assert.Equal(open.Files.Select(f => f.Path), folded.Files.Select(f => f.Path));
        foreach (PlanFile file in open.Files)
        {
            Assert.Equal(file.Content, Text(folded, file.Path));
        }
    }

    [Fact]
    public void The_plan_lists_each_group_with_its_parts_and_the_arrows_to_it()
    {
        string design = Text(Plan(Grouped()), "technical-design.md");

        Assert.Contains("## Groups\n", design, StringComparison.Ordinal);
        Assert.Matches(@"\n\| Ordering \\\| core \| Order Service, Orders DB \| .*Partner.*sends files.*\|\n", design);
    }

    [Fact]
    public void An_arrow_to_a_group_without_parts_is_in_the_plan_too()
    {
        CascadeDocument document = Grouped();
        CascadeDocument emptied = document with { Nodes = [.. document.Nodes.Select(n => n with { GroupId = null })] };

        Assert.Matches(@"\n\| Ordering \\\| core \| None in this plan \| .*Partner.*sends files.*\|\n", Text(Plan(emptied), "technical-design.md"));
    }

    [Theory]
    [InlineData("group", "Ordering | core", "2 parts")]
    [InlineData("page", null, null)]
    public void An_image_of_the_page_shows_what_is_closed_as_one_card(string closed, string? name, string? parts)
    {
        CascadeDocument document = Grouped(closed);
        XElement svg = XElement.Parse(PageImages.Svg(document, "all"));
        string[] texts = [.. svg.Descendants(Svg + "text").Select(t => t.Value)];

        Assert.Contains(name ?? document.Name, texts);
        Assert.Contains(parts ?? "4 parts", texts);
        Assert.DoesNotContain("Orders DB", texts);
        Assert.Equal(closed == "group", texts.Contains("API Gateway"));
    }
}
