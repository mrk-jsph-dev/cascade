using Cascade.Catalog.Data;

namespace Cascade.Catalog.Tests;

public sealed class CatalogSetTests
{
    [Fact]
    public void The_embedded_catalog_loads_and_is_consistent()
    {
        CatalogSet set = CatalogSet.Embedded;

        Assert.Equal(set.Dependencies.CatalogVersion, set.Providers.CatalogVersion);
        Assert.Equal("net10.0", set.Dependencies.RecommendedFramework.Id);
        Assert.Contains(set.Providers.Targets, t => t.Id == "local" && t.Status == SupportStatus.Supported);
    }

    [Fact]
    public void Every_option_category_has_a_supported_default_and_every_profile_chooses_each_category()
    {
        DependencyCatalog catalog = CatalogSet.Embedded.Dependencies;

        foreach (CatalogCategory category in catalog.Categories)
        {
            Assert.Equal(SupportStatus.Supported, catalog.FindOption(category.DefaultOption)!.Status);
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
            Categories = [embedded.Dependencies.Categories[0] with { DefaultOption = "efcore" }, .. embedded.Dependencies.Categories.Skip(1)],
        };

        Assert.Throws<CatalogFormatException>(() => new CatalogSet(duplicateOption, embedded.Providers, embedded.Practices));
        Assert.Throws<CatalogFormatException>(() => new CatalogSet(badDefault, embedded.Providers, embedded.Practices));
        Assert.Throws<CatalogFormatException>(() => new CatalogSet(embedded.Dependencies, embedded.Providers with { CatalogVersion = "0.0.1" }, embedded.Practices));
    }

    [Fact]
    public void The_catalog_files_parse_and_unknown_members_are_rejected()
    {
        byte[] catalog = File.ReadAllBytes(CatalogFile("catalog.json"));
        byte[] providers = File.ReadAllBytes(CatalogFile("providers.json"));
        byte[] practices = File.ReadAllBytes(CatalogFile("practices.json"));
        byte[] extended = System.Text.Encoding.UTF8.GetBytes(
            System.Text.Encoding.UTF8.GetString(providers).Replace("\"snapshotDate\"", "\"unexpected\": 1, \"snapshotDate\"", StringComparison.Ordinal));

        Assert.NotNull(CatalogSet.Parse(catalog, providers, practices));
        CatalogFormatException error = Assert.Throws<CatalogFormatException>(() => CatalogSet.Parse(catalog, extended, practices));
        Assert.Contains("providers.json", error.Message, StringComparison.Ordinal);
    }

    private static string CatalogFile(string name) => Path.Combine(AppContext.BaseDirectory, "catalog", name);
}
