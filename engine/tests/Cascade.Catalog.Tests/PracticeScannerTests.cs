using Cascade.Catalog.Practices;

namespace Cascade.Catalog.Tests;

public sealed class PracticeScannerTests
{
    private static PracticesBaseline Baseline => CatalogSet.Embedded.Practices;

    [Theory]
    [InlineData("src/A/Program.cs", "using RabbitMQ.Client;\nIModel channel = connection.CreateModel();", "messaging-async-channel")]
    [InlineData("src/A/Startup.cs", "host.UseStartup<Startup>();", "runtime-startup-class")]
    [InlineData("src/A/A.csproj", "<PackageReference Include=\"Swashbuckle.AspNetCore\" />", "api-swashbuckle")]
    [InlineData("src/A/Data.cs", "string sql = $\"SELECT * FROM t WHERE id = {id}\";", "data-concatenated-sql")]
    [InlineData("src/A/Data.cs", "string sql = \"SELECT * FROM t WHERE id = \" + id;", "data-concatenated-sql")]
    [InlineData("src/A/Dockerfile", "FROM mcr.microsoft.com/dotnet/aspnet:latest\nUSER root\n", "containers-pinned-tags")]
    [InlineData("src/A/Dockerfile", "FROM mcr.microsoft.com/dotnet/aspnet\n", "containers-pinned-tags")]
    [InlineData("src/A/Dockerfile", "FROM x:1-chiseled\nUSER root\n", "containers-root-user")]
    [InlineData("docker-compose.yml", "version: \"3.8\"\nservices:\n  a:\n    image: x:1\n    links:\n      - b\n", "compose-spec")]
    [InlineData(".github/workflows/ci.yml", "permissions: {}\njobs:\n  a:\n    steps:\n      - uses: actions/checkout@v4\n", "ci-pinned-actions")]
    [InlineData("tests/A/A.csproj", "<PackageReference Include=\"FluentAssertions\" />", "tests-xunit-v3")]
    [InlineData("src/A/appsettings.json", "{ \"ConnectionStrings\": { \"Db\": \"Host=x;Password=secret\" } }", "config-no-secrets")]
    public void Forbidden_patterns_are_reported(string path, string content, string practice)
    {
        IReadOnlyList<PracticeFinding> findings = PracticeScanner.Scan(Baseline, [(path, content)]);

        Assert.Contains(findings, f => f.PracticeId == practice && f.Path == path);
    }

    [Fact]
    public void Findings_name_the_line_of_the_match()
    {
        IReadOnlyList<PracticeFinding> findings = PracticeScanner.Scan(Baseline, [("a/B.cs", "line one\nline two\ndb.Database.EnsureCreated();\n")]);

        PracticeFinding finding = Assert.Single(findings, f => f.PracticeId == "data-ensure-created");
        Assert.Equal(3, finding.Line);
    }

    [Fact]
    public void A_required_pattern_missing_from_every_selected_file_is_reported_once()
    {
        IReadOnlyList<PracticeFinding> findings = PracticeScanner.Scan(Baseline, [("a/Dockerfile", "FROM x:1\nUSER app\n"), ("b/Dockerfile", "FROM y:2\n")]);

        PracticeFinding finding = Assert.Single(findings, f => f.PracticeId == "containers-sdk-runtime");
        Assert.Null(finding.Path);
    }

    [Fact]
    public void Required_patterns_without_any_selected_file_are_not_reported()
    {
        IReadOnlyList<PracticeFinding> findings = PracticeScanner.Scan(Baseline, [("README.md", "hello")]);

        Assert.Empty(findings);
    }

    [Fact]
    public void Pinned_actions_and_parameterized_sql_pass()
    {
        (string, string)[] files =
        [
            (".github/workflows/ci.yml", "permissions:\n  contents: read\njobs:\n  a:\n    steps:\n      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1\n"),
            ("src/A/Data.cs", "private const string Sql = \"SELECT id FROM t WHERE id = @Id\";"),
        ];

        IReadOnlyList<PracticeFinding> findings = PracticeScanner.Scan(Baseline, files);

        Assert.DoesNotContain(findings, f => f.PracticeId is "ci-pinned-actions" or "data-concatenated-sql");
    }

    [Theory]
    [InlineData("appsettings.Development.json", "appsettings*.json", true)]
    [InlineData("appsettings.json", "appsettings*.json", true)]
    [InlineData("settings.json", "appsettings*.json", false)]
    [InlineData("Dockerfile", "Dockerfile", true)]
    [InlineData("Dockerfile.dev", "Dockerfile", false)]
    [InlineData("a.b.c", "a*b*c", true)]
    [InlineData("ac", "a*b*c", false)]
    public void Globs_match_whole_file_names(string name, string glob, bool expected)
    {
        Assert.Equal(expected, PracticeScanner.MatchesGlob(name, glob));
    }
}
