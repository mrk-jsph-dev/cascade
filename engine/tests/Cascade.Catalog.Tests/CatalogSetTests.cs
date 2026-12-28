using Cascade.Catalog.Data;

namespace Cascade.Catalog.Tests;

public sealed class CatalogSetTests
{
    [Fact]
    public void The_embedded_catalog_loads_and_is_consistent()
    {
        CatalogSet set = CatalogSet.Embedded;

        Assert.Equal(set.Dependencies.CatalogVersion, set.Providers.CatalogVersion);
        Assert.Equal("net10.0", set.Dependencies.RecommendedRuntime("dotnet").Id);
        Assert.Equal("nodejs-26", set.Dependencies.RecommendedRuntime("node").Id);
        Assert.Equal("python-3.15", set.Dependencies.RecommendedRuntime("python").Id);
        Assert.Equal("java-25", set.Dependencies.RecommendedRuntime("java").Id);
        Assert.Contains(set.Providers.Targets, t => t.Id == "local" && t.Status == SupportStatus.Supported);
    }

    [Fact]
    public void Every_option_category_has_a_supported_default_and_every_profile_chooses_each_category()
    {
        DependencyCatalog catalog = CatalogSet.Embedded.Dependencies;

        foreach (CatalogCategory category in catalog.Categories)
        {
            Assert.All(category.Defaults.Values, id => Assert.Equal(SupportStatus.Supported, catalog.FindOption(id)!.Status));
            Assert.All(catalog.Profiles, p => Assert.NotNull(p.OptionFor(category.Id)));
        }
    }

    [Fact]
    public void Images_are_pinned_to_tags_other_than_latest()
    {
        Assert.All(CatalogSet.Embedded.Dependencies.Images, image =>
        {
            Assert.False(string.IsNullOrWhiteSpace(image.Tag));
            Assert.NotEqual("latest", image.Tag);
            Assert.DoesNotContain("latest", image.Tag, StringComparison.Ordinal);
        });
    }

    [Fact]
    public void Blocked_versions_name_the_advisory_that_blocks_them()
    {
        IEnumerable<PackageVersionEntry> blocked = CatalogSet.Embedded.Dependencies.Packages
            .SelectMany(p => p.Versions)
            .Where(v => v.Status == VersionStatus.Blocked);

        Assert.All(blocked, v => Assert.NotEmpty(v.Advisories));
        Assert.All(
            CatalogSet.Embedded.Dependencies.Packages.SelectMany(p => p.Versions).Where(v => v.Status == VersionStatus.Recommended),
            v => Assert.Empty(v.Advisories));
    }

    [Fact]
    public void Inconsistent_catalogs_are_rejected()
    {
        CatalogSet embedded = CatalogSet.Embedded;
        DependencyCatalog duplicateOption = embedded.Dependencies with
        {
            Options = [.. embedded.Dependencies.Options, embedded.Dependencies.Options[0]],
        };
        DependencyCatalog badDefault = embedded.Dependencies with
        {
            Categories = [embedded.Dependencies.Categories[0] with { Defaults = new Dictionary<string, string> { ["dotnet"] = "efcore", ["node"] = "fastify", ["python"] = "fastapi", ["java"] = "spring-boot" } }, .. embedded.Dependencies.Categories.Skip(1)],
        };

        Assert.Throws<CatalogFormatException>(() => new CatalogSet(duplicateOption, embedded.Providers, embedded.Practices, embedded.Pipeline));
        Assert.Throws<CatalogFormatException>(() => new CatalogSet(badDefault, embedded.Providers, embedded.Practices, embedded.Pipeline));
        Assert.Throws<CatalogFormatException>(() => new CatalogSet(embedded.Dependencies, embedded.Providers with { CatalogVersion = "0.0.1" }, embedded.Practices, embedded.Pipeline));
    }

    [Fact]
    public void Another_language_needs_only_catalog_entries()
    {
        CatalogSet embedded = CatalogSet.Embedded;
        DependencyCatalog dependencies = embedded.Dependencies;
        LanguageEntry language = new() { Id = "sample", Label = "Sample", Status = SupportStatus.Supported };
        DependencyCatalog extended = dependencies with
        {
            Languages = [.. dependencies.Languages, language],
            Runtimes = [.. dependencies.Runtimes, dependencies.RecommendedRuntime("node") with { Id = "sample-1", Language = "sample" }],
            Options = [.. dependencies.Options, .. dependencies.Categories.Select(c => dependencies.FindOption(c.Defaults["node"])! with { Id = $"sample-{c.Id}", Language = "sample" })],
            Categories = [.. dependencies.Categories.Select(c => c with { Defaults = new Dictionary<string, string>(c.Defaults) { ["sample"] = $"sample-{c.Id}" } })],
        };

        var set = new CatalogSet(extended, embedded.Providers, embedded.Practices, embedded.Pipeline);

        Assert.Equal("sample-1", set.Dependencies.RecommendedRuntime("sample").Id);
        CascadeDocument document = Documents.Load("ecommerce", json => json["design"]!["technologies"] = new System.Text.Json.Nodes.JsonArray(Documents.Technology("n-orders", "data-access", "sample-persistence")));
        Assert.Equal("sample", Resolution.ComponentLanguage.Of(document, document.Nodes.Single(n => n.Id == "n-orders"), set));
        Assert.Throws<CatalogFormatException>(() => new CatalogSet(extended with { Runtimes = dependencies.Runtimes }, embedded.Providers, embedded.Practices, embedded.Pipeline));
    }

    [Theory]
    [InlineData("2031-10-31", true)]
    [InlineData("2031-10", true)]
    [InlineData("2031", false)]
    [InlineData("2031-13", false)]
    [InlineData("October 2031", false)]
    public void Support_ends_on_a_day_or_in_a_month(string supportEnds, bool valid)
    {
        CatalogSet embedded = CatalogSet.Embedded;
        DependencyCatalog dependencies = embedded.Dependencies with
        {
            Runtimes = [.. embedded.Dependencies.Runtimes.Select(r => r.Id == "python-3.15" ? r with { SupportEnds = supportEnds } : r)],
        };

        Exception? error = Record.Exception(() => new CatalogSet(dependencies, embedded.Providers, embedded.Practices, embedded.Pipeline));

        Assert.Equal(valid, error is null);
        Assert.True(valid || error is CatalogFormatException);
    }

    [Fact]
    public void Support_dates_in_notes_match_the_recorded_end_of_support()
    {
        foreach (RuntimeEntry runtime in CatalogSet.Embedded.Dependencies.Runtimes.Where(r => r.Note.Contains("until", StringComparison.Ordinal)))
        {
            bool monthOnly = runtime.SupportEnds.Length == "yyyy-MM".Length;
            string date = DateOnly.ParseExact(runtime.SupportEnds, monthOnly ? "yyyy-MM" : "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture)
                .ToString(monthOnly ? "MMMM yyyy" : "d MMMM yyyy", System.Globalization.CultureInfo.InvariantCulture);
            Assert.EndsWith($"supported until {date}.", runtime.Note, StringComparison.Ordinal);
        }
    }

    [Fact]
    public void The_catalog_files_parse_and_unknown_members_are_rejected()
    {
        byte[] catalog = File.ReadAllBytes(CatalogFile("catalog.json"));
        byte[] providers = File.ReadAllBytes(CatalogFile("providers.json"));
        byte[] pipeline = File.ReadAllBytes(CatalogFile("pipeline.json"));
        byte[] practices = File.ReadAllBytes(CatalogFile("practices.json"));
        byte[] extended = System.Text.Encoding.UTF8.GetBytes(
            System.Text.Encoding.UTF8.GetString(providers).Replace("\"snapshotDate\"", "\"unexpected\": 1, \"snapshotDate\"", StringComparison.Ordinal));

        Assert.NotNull(CatalogSet.Parse(catalog, providers, practices, pipeline));
        CatalogFormatException error = Assert.Throws<CatalogFormatException>(() => CatalogSet.Parse(catalog, extended, practices, pipeline));
        Assert.Contains("providers.json", error.Message, StringComparison.Ordinal);
    }

    private static string CatalogFile(string name) => Path.Combine(AppContext.BaseDirectory, "catalog", name);
}
