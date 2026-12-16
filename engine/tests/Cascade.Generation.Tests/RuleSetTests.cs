using Cascade.Generation.Compatibility;

namespace Cascade.Generation.Tests;

public sealed class RuleSetTests
{
    [Fact]
    public void The_web_rule_reference_matches_the_rules_in_this_build()
    {
        // The docs page that lists every rule is prerendered without the engine, from this checked-in
        // copy. Regenerate it with: dotnet run --project engine/src/Cascade.Cli -- rules --out apps/web/app/docs/rules.json
        string path = Path.Combine(RepositoryRoot(), "apps", "web", "app", "docs", "rules.json");

        Assert.Equal(RuleSet.Current.ToJson(), File.ReadAllText(path));
    }

    [Fact]
    public void Lists_both_catalogs_in_their_own_order()
    {
        Assert.Equal(Validation.RuleCatalog.All, RuleSet.Current.Validation);
        Assert.Equal(CompatibilityRuleCatalog.All, RuleSet.Current.Compatibility);
    }

    private static string RepositoryRoot()
    {
        DirectoryInfo? directory = new(AppContext.BaseDirectory);
        while (directory is not null && !File.Exists(Path.Combine(directory.FullName, "engine", "Cascade.slnx")))
        {
            directory = directory.Parent;
        }

        return directory?.FullName ?? throw new InvalidOperationException("Repository root (with engine/Cascade.slnx) not found above the test output.");
    }
}
