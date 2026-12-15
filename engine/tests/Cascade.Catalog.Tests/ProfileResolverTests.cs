using System.Text.Json.Nodes;
using Cascade.Catalog.Resolution;

namespace Cascade.Catalog.Tests;

public sealed class ProfileResolverTests
{
    private static IReadOnlyList<NodeProfile> Resolve(CascadeDocument document) =>
        ProfileResolver.Resolve(document, CatalogSet.Embedded.Dependencies);

    [Fact]
    public void Without_choices_every_relevant_category_uses_the_catalog_default()
    {
        NodeProfile orders = Resolve(Documents.Load("ecommerce")).Single(p => p.NodeId == "n-orders");

        Assert.All(orders.Options, o => Assert.Equal(Provenance.Default, o.Provenance));
        Assert.Equal("efcore", orders.OptionFor("persistence"));
        Assert.Equal("redis", orders.OptionFor("cache"));
    }

    [Fact]
    public void Categories_the_component_does_not_use_are_left_out()
    {
        IReadOnlyList<NodeProfile> profiles = Resolve(Documents.Load("ecommerce"));

        NodeProfile gateway = profiles.Single(p => p.NodeId == "n-gateway");
        NodeProfile inventory = profiles.Single(p => p.NodeId == "n-inventory");
        Assert.Equal(["logging", "gateway"], gateway.Options.Select(o => o.Category));
        Assert.Null(inventory.OptionFor("cache"));
        Assert.DoesNotContain(profiles, p => p.NodeKind is not ("gateway" or "service" or "worker"));
    }

    [Fact]
    public void Overrides_take_precedence_over_global_choices()
    {
        CascadeDocument document = Documents.Load("ecommerce", json =>
        {
            JsonObject implementation = json.Implementation();
            implementation["global"]!["options"] = new JsonArray(Documents.Choice("persistence", "dapper"));
            implementation["overrides"] = new JsonArray(Documents.Override("n-orders", [Documents.Choice("persistence", "efcore"), Documents.Choice("gateway", "yarp")]));
        });

        IReadOnlyList<NodeProfile> profiles = Resolve(document);
        NodeProfile orders = profiles.Single(p => p.NodeId == "n-orders");
        NodeProfile payments = profiles.Single(p => p.NodeId == "n-payments");

        Assert.Equal(new ResolvedOption("persistence", "efcore", Provenance.Overridden), orders.Options.Single(o => o.Category == "persistence"));
        Assert.Equal(new ResolvedOption("persistence", "dapper", Provenance.Inherited), payments.Options.Single(o => o.Category == "persistence"));
        Assert.Equal(["gateway"], orders.IgnoredOverrides);
    }

    [Fact]
    public void Pins_on_a_component_replace_global_pins_of_the_same_package()
    {
        CascadeDocument document = Documents.Load("ecommerce", json =>
        {
            JsonObject implementation = json.Implementation();
            implementation["global"]!["packageVersions"] = new JsonArray(Documents.Pin("Dapper", "2.1.66"), Documents.Pin("Npgsql", "10.0.3"));
            implementation["overrides"] = new JsonArray(Documents.Override("n-orders", [], [Documents.Pin("dapper", "2.1.100")]));
        });

        NodeProfile orders = Resolve(document).Single(p => p.NodeId == "n-orders");

        Assert.Equal(
            [new ResolvedPin("dapper", "2.1.100", Provenance.Overridden), new ResolvedPin("Npgsql", "10.0.3", Provenance.Inherited)],
            orders.Pins);
    }

    [Fact]
    public void Applying_a_profile_sets_global_options_and_clears_override_options()
    {
        CascadeDocument document = Documents.Load("ecommerce", json =>
            json.Implementation()["overrides"] = new JsonArray(Documents.Override("n-orders", [Documents.Choice("api", "controllers")], [Documents.Pin("Dapper", "2.1.100")])));

        CascadeDocument applied = ProfileApplication.Apply(document, CatalogSet.Embedded.Dependencies, "controllers-dapper");

        Assert.Equal(7, applied.Implementation.Global.Options.Count);
        NodeOverride orders = Assert.Single(applied.Implementation.Overrides);
        Assert.Empty(orders.Options);
        Assert.Single(orders.PackageVersions);
        Assert.Throws<KeyNotFoundException>(() => ProfileApplication.Apply(document, CatalogSet.Embedded.Dependencies, "missing"));
    }
}
