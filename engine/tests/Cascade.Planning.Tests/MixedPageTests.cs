using System.Text.Json.Nodes;
using System.Xml.Linq;
using Cascade.Model.Serialization;
using Cascade.Planning.Package;

namespace Cascade.Planning.Tests;

/// <summary>One page that holds components, cloud services, pipeline stages and drawings together.</summary>
public sealed class MixedPageTests
{
    private static readonly XNamespace Svg = "http://www.w3.org/2000/svg";

    private static string Text(PlanPackage package, string path) => package.Files.Single(f => f.Path == path).Content;

    private static JsonNode Json(string text) => JsonNode.Parse(text)!;

    // The orders service (resized) and its database, the cloud service the orders service runs on under
    // the same id, one stage, three boxes, an arrow between two of them and a pen stroke.
    private static CascadeDocument Mixed() => Fixtures.Mutate("simple-ready", json =>
    {
        JsonNode delivery = json["design"]!["delivery"]!;
        delivery["target"] = "azure";
        delivery["targetDecision"] = Json("""{"status":"confirmed","source":"user"}""");
        delivery["services"] = Json("""[{"id":"n-orders","mappingId":"azure-container-apps","decision":{"status":"confirmed","source":"user"},"nodeIds":["n-orders"],"environments":[]}]""");
        delivery["pipeline"]!["stages"] = Json("""[{"id":"st-build","name":"Build it","kind":"build","dependsOn":[],"steps":[]}]""");
        json["pages"] = Json("""
            [{"id":"all","name":"Everything",
              "layout":{
                "nodes":[{"nodeId":"n-orders","x":0,"y":0,"width":320,"height":120},{"nodeId":"n-orders-db","x":0,"y":400}],
                "services":[{"serviceId":"n-orders","x":600,"y":24}],
                "stages":[{"stageId":"st-build","x":600,"y":400}],
                "groups":[],"viewport":{"x":0,"y":0,"zoom":1}},
              "annotations":[
                {"id":"a-asked","shape":"rectangle","x":0,"y":700,"width":160,"height":80,"text":"Fraud\ncheck","includeInPlan":true},
                {"id":"a-out","shape":"ellipse","x":300,"y":700,"width":160,"height":80,"text":"Scrap","includeInPlan":false},
                {"id":"a-new","shape":"diamond","x":600,"y":700,"width":160,"height":80,"text":"Never asked","layer":4},
                {"id":"a-1","shape":"arrow","points":[{"x":160,"y":740},{"x":600,"y":740}],"start":{"kind":"shape","id":"a-asked"},"end":{"kind":"shape","id":"a-new"},"text":""},
                {"id":"a-2","shape":"arrow","points":[{"x":300,"y":740},{"x":160,"y":740}],"start":{"kind":"shape","id":"a-out"},"end":{"kind":"shape","id":"a-asked"},"text":"dropped"},
                {"id":"a-pen","shape":"draw","points":[{"x":0,"y":900},{"x":40,"y":920},{"x":80,"y":900}],"text":""}]}]
            """);
    });

    [Fact]
    public void One_diagram_shows_every_kind_of_part_and_the_lines_between_them()
    {
        PlanPackage package = PlanPackageBuilder.Build(Mixed());

        Assert.Equal(["architecture.svg"], package.Files.Select(f => f.Path).Where(p => p.EndsWith(".svg", StringComparison.Ordinal)));
        XElement svg = XElement.Parse(Text(package, "architecture.svg"));
        string[] texts = [.. svg.Descendants(Svg + "text").Select(t => t.Value)];
        Assert.Equal(2, texts.Count(t => t == "Order Service"));
        Assert.Contains("Build it", texts);
        // The component is on no other page, so the rest of the architecture is drawn in a row below.
        Assert.Contains("API Gateway", texts);

        // The resized card, and the line from the middle of its right side to the service's left side.
        Assert.Contains(svg.Descendants(Svg + "rect"), r => (string?)r.Attribute("width") == "320" && (string?)r.Attribute("height") == "120" && r.Attribute("stroke") is not null);
        Assert.Contains(svg.Descendants(Svg + "path"), p => (string?)p.Attribute("d") == "M320,60 L600,60");
        Assert.Contains("Runs on", texts);
        Assert.Matches(@"\n  C\d+ -->\|""Runs on""\| S1\n", Text(package, "architecture-diagrams.md"));
    }

    [Fact]
    public void A_box_without_a_type_is_an_open_question_and_a_box_left_out_is_nowhere()
    {
        PlanPackage package = PlanPackageBuilder.Build(Mixed());

        string open = Text(package, "open-decisions.md");
        Assert.Matches(@"\| O\d+ \| What is “Fraud check” on the page “Everything”\? It has an arrow to “Never asked”\. \| Not decided yet \|", open);
        Assert.DoesNotContain("What is “Never asked”", open, StringComparison.Ordinal);
        Assert.DoesNotContain("Scrap", string.Concat(package.Files.Select(f => f.Content)), StringComparison.Ordinal);
        Assert.DoesNotContain("dropped", Text(package, "architecture.svg"), StringComparison.Ordinal);
        // The image of the page still shows it: only the plan leaves it out.
        Assert.Contains("Scrap", PageImages.Svg(Mixed(), "all"), StringComparison.Ordinal);
    }

    [Theory]
    [InlineData(null, "technical-design.md")]
    [InlineData(DesignArea.Cloud, null)]
    public void An_arrow_between_parts_of_different_kinds_is_listed_with_its_words(DesignArea? design, string? listedIn)
    {
        CascadeDocument mixed = Mixed();
        Page page = mixed.Pages[0];
        Annotation arrow = page.Annotations.First(a => a.Id == "a-1");
        PlanPackage package = PlanPackageBuilder.Build(
            mixed with
            {
                Pages =
                [
                    page with
                    {
                        Annotations =
                        [
                            .. page.Annotations.Select(a => a.Id == "a-1" ? a with { Text = "asks\nfirst" } : a),
                            arrow with { Id = "a-3", Start = new ArrowEnd { Kind = ArrowTargetKind.Stage, Id = "st-build" }, End = new ArrowEnd { Kind = ArrowTargetKind.Component, Id = "n-orders" }, Text = "tests | checks" },
                        ],
                    },
                ],
            },
            new PlanOptions { Design = design });

        Assert.Contains(package.Files, f => f.Path == "open-decisions.md" && f.Content.Contains("It has an arrow to “Never asked” (“asks first”).", StringComparison.Ordinal));
        string[] listed = [.. package.Files.Where(f => f.Content.Contains("## Other arrows\n", StringComparison.Ordinal)).Select(f => f.Path)];

        // A plan of the cloud alone has no stages, so the arrow from one is not in it.
        Assert.Equal(listedIn is null ? [] : [listedIn], listed);
        if (listedIn is not null)
        {
            Assert.Matches(@"\n\| Build it.* \| Order Service.* \| “tests \\\| checks” \|\n", Text(package, listedIn));
        }
    }

    [Fact]
    public void Items_are_drawn_in_layer_order_with_pen_strokes_as_curves()
    {
        string svg = PageImages.Svg(Mixed(), "all");
        int At(string text) => svg.IndexOf(text, StringComparison.Ordinal);

        Assert.True(At("Fraud") < At("Build it"), "A shape lies behind the cards.");
        Assert.True(At("Build it") < At("M0,900 Q40,920 60,910 L80,900"), "A pen stroke lies over the cards.");
        Assert.True(At("M0,900") < At("Never asked"), "A shape brought to the front lies over everything.");
    }

    [Fact]
    public void A_plan_of_one_design_keeps_only_its_parts_of_the_page()
    {
        PlanPackage cloud = PlanPackageBuilder.Build(Mixed(), new PlanOptions { Design = DesignArea.Cloud });
        PlanPackage architecture = PlanPackageBuilder.Build(Mixed(), new PlanOptions { Design = DesignArea.Architecture });

        Assert.Contains("cloud.svg", cloud.Files.Select(f => f.Path));
        Assert.DoesNotContain("Build it", Text(cloud, "cloud.svg"), StringComparison.Ordinal);
        Assert.DoesNotContain("Runs on", Text(cloud, "cloud.svg"), StringComparison.Ordinal);
        Assert.DoesNotContain("Build it", Text(architecture, "architecture.svg"), StringComparison.Ordinal);
        Assert.DoesNotContain("Runs on", Text(architecture, "architecture.svg"), StringComparison.Ordinal);
    }

    // A page of its own with one undecided box, in a project whose components are on no page.
    private static CascadeDocument UndecidedOnItsOwnPage() => Fixtures.Mutate("simple-ready", json =>
    {
        JsonNode mixed = JsonNode.Parse(CascadeDocumentSerializer.Serialize(Mixed()))!;
        json["design"] = mixed["design"]!.DeepClone();
        json["pages"] = Json("""
            [{"id":"parts","name":"Parts",
              "layout":{"nodes":[],"services":[{"serviceId":"n-orders","x":0,"y":0}],"stages":[{"stageId":"st-build","x":600,"y":0}],"groups":[],"viewport":{"x":0,"y":0,"zoom":1}},
              "annotations":[]},
             {"id":"ideas","name":"Ideas",
              "layout":{"nodes":[],"groups":[],"viewport":{"x":0,"y":0,"zoom":1}},
              "annotations":[{"id":"a-asked","shape":"rectangle","x":0,"y":0,"width":160,"height":80,"text":"Fraud check","includeInPlan":true}]}]
            """);
    });

    [Theory]
    [InlineData(DesignArea.Cloud)]
    [InlineData(DesignArea.Pipeline)]
    public void A_plan_of_one_design_shows_an_undecided_box_without_the_components(DesignArea design)
    {
        PlanPackage package = PlanPackageBuilder.Build(UndecidedOnItsOwnPage(), new PlanOptions { Design = design });

        Assert.DoesNotContain("architecture.svg", package.Files.Select(f => f.Path));
        string drawing = Text(package, "drawing.svg");
        Assert.Contains("Fraud check", drawing, StringComparison.Ordinal);
        Assert.DoesNotContain("Orders", drawing, StringComparison.Ordinal);
        Assert.Contains("Fraud check", Text(package, "open-decisions.md"), StringComparison.Ordinal);
    }
}
