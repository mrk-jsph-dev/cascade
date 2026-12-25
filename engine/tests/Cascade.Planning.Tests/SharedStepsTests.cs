using System.Text.Json.Nodes;
using Cascade.Planning.Package;

namespace Cascade.Planning.Tests;

/// <summary>The setup, build, test and audit steps that Node.js, Python and Java share.</summary>
public sealed class SharedStepsTests
{
    private static readonly PlanOptions Both = new() { IncludeInfrastructure = true, IncludePipeline = true };

    private static string Content(PlanPackage package, string path) => package.Files.Single(f => f.Path == path).Content;

    private static JsonArray Steps(JsonObject json, int stage) => json["design"]!["delivery"]!["pipeline"]!["stages"]![stage]!["steps"]!.AsArray();

    private static JsonObject Step(string id, string action, string? tool = null)
    {
        var step = new JsonObject { ["id"] = id, ["action"] = action };
        if (tool is not null)
        {
            step["tool"] = tool;
        }

        return step;
    }

    private static void Replace(JsonObject json, int stage, params JsonObject[] steps)
    {
        JsonArray array = Steps(json, stage);
        array.Clear();
        foreach (JsonObject step in steps)
        {
            array.Add(step);
        }
    }

    private static void SetRuntime(JsonObject json, string nodeId, string runtime) =>
        json["design"]!["technologies"]!.AsArray().Single(t => (string)t!["scope"]!["targetId"]! == nodeId && (string)t["capability"]! == "language-framework")!["choice"] = runtime;

    // The first job of the workflow, up to the next one.
    private static string BuildJob(PlanPackage package) => Content(package, "reference/github-workflows/delivery.yml").Split("\n  test:\n")[0].Split("steps:\n")[1] + "\n";

    [Theory]
    [InlineData("node-services", "npm", "actions/setup-node@", "node-version: \"26\"", "npm ci|npm run build", "npm test", "npm audit")]
    [InlineData("node-services", "pnpm", "pnpm/setup@", "runtime: node@26", "pnpm install --frozen-lockfile|pnpm run build", "pnpm test", "pnpm audit")]
    [InlineData("python-services", "pip", "actions/setup-python@", "python-version: \"3.15\"", "python -m pip install -r requirements.txt", "python -m pytest", "pipx run pip-audit -r requirements.txt")]
    [InlineData("python-services", "uv", "astral-sh/setup-uv@", "python-version: \"3.15\"\n          enable-cache: false", "uv sync --locked", "uv run pytest", "uvx pip-audit --disable-pip --require-hashes -r requirements-audit.txt")]
    [InlineData("java-services", "maven", "actions/setup-java@", "java-version: \"25\"", "mvn --batch-mode -DskipTests package", "mvn --batch-mode test", "scan source --lockfile pom.xml")]
    [InlineData("java-services", "gradle", "actions/setup-java@", "distribution: corretto", "./gradlew assemble", "./gradlew test", "scan source --lockfile gradle.lockfile")]
    public void Each_tool_gets_its_setup_action_and_commands_and_installs_once_per_job(string design, string tool, string action, string input, string build, string test, string audit)
    {
        CascadeDocument document = Fixtures.Mutate(design, json =>
            Replace(json, 0, Step("s1", "checkout"), Step("s2", "setup-runtime", tool), Step("s3", "build", tool), Step("s4", "test", tool), Step("s5", "audit", tool)));

        PlanPackage package = PlanPackageBuilder.Build(document, Both);

        Assert.Equal(ArtifactStatus.NeedsExternalValidation, package.Readiness.Artifacts[1].Status);
        string job = BuildJob(package);
        Assert.Contains($"uses: {action}", job, StringComparison.Ordinal);
        Assert.Contains(input, job, StringComparison.Ordinal);
        foreach (string command in (string[])[.. build.Split('|'), test, audit])
        {
            Assert.Equal(1, Count(job, command + "\n"));
        }

        Assert.Contains("## What the build steps expect", Content(package, "reference/README.md"), StringComparison.Ordinal);
    }

    [Fact]
    public void Every_action_and_image_is_pinned()
    {
        string workflow = Content(PlanPackageBuilder.Build(Fixtures.Load("shared-steps"), Both), "reference/github-workflows/delivery.yml");

        Assert.All(workflow.Split('\n').Where(l => l.Contains("uses: ", StringComparison.Ordinal)), l => Assert.Matches("uses: [a-z-]+/[a-z-]+@[0-9a-f]{40} # v", l));
        Assert.All(workflow.Split('\n').Where(l => l.Contains("docker run", StringComparison.Ordinal)), l => Assert.Matches("@sha256:[0-9a-f]{64} ", l));
    }

    [Fact]
    public void A_design_in_four_languages_covers_every_component()
    {
        PlanPackage package = PlanPackageBuilder.Build(Fixtures.Load("shared-steps"), Both);

        Assert.All(package.Readiness.Artifacts, a => Assert.Equal(ArtifactStatus.NeedsExternalValidation, a.Status));
        string pipeline = Content(package, "pipeline.md");
        Assert.DoesNotContain("do not cover", pipeline, StringComparison.Ordinal);
        Assert.DoesNotContain("More than one", pipeline, StringComparison.Ordinal);
        Assert.Contains("Install dependencies (Python, uv)", pipeline, StringComparison.Ordinal);
    }

    [Fact]
    public void Components_in_a_language_without_steps_are_named()
    {
        CascadeDocument document = Fixtures.Mutate("shared-steps", json =>
        {
            for (int stage = 0; stage < 3; stage++)
            {
                JsonArray steps = Steps(json, stage);
                foreach (JsonNode? step in steps.Where(s => (string?)s!["tool"] == "uv").ToList())
                {
                    steps.Remove(step);
                }
            }
        });

        string pipeline = Content(PlanPackageBuilder.Build(document, Both), "pipeline.md");

        Assert.Contains("## Components the .NET, Node.js and Java steps do not cover", pipeline, StringComparison.Ordinal);
        Assert.Contains("do not build, test or check these: Delivery Worker.", pipeline, StringComparison.Ordinal);
    }

    [Fact]
    public void Steps_for_a_language_nothing_uses_make_the_workflow_unavailable()
    {
        CascadeDocument document = Fixtures.Mutate("python-services", json => Steps(json, 0).Add(Step("extra", "build", "maven")));

        ReferenceArtifact workflow = PlanPackageBuilder.Build(document, Both).Readiness.Artifacts[1];

        Assert.Equal(ArtifactStatus.NeedsConfiguration, workflow.Status);
        Assert.Equal("Replace the Java steps in Build; no component uses Java.", workflow.Reason);
    }

    [Fact]
    public void A_step_edited_to_have_no_tool_makes_the_workflow_unavailable()
    {
        CascadeDocument document = Fixtures.Mutate("java-services", json => Steps(json, 0)[2]!.AsObject().Remove("tool"));

        PlanPackage package = PlanPackageBuilder.Build(document, Both);

        Assert.Equal("Choose a build tool for every step in Build.", package.Readiness.Artifacts[1].Reason);
        Assert.DoesNotContain(package.Files, f => f.Path.EndsWith("delivery.yml", StringComparison.Ordinal));
    }

    [Fact]
    public void Setup_installs_the_newest_recorded_version_and_the_plan_names_the_others()
    {
        CascadeDocument document = Fixtures.Mutate("java-services", json => SetRuntime(json, "n-delivery", "java-21"));

        PlanPackage package = PlanPackageBuilder.Build(document, Both);

        Assert.Contains("java-version: \"25\"", BuildJob(package), StringComparison.Ordinal);
        string versions = Content(package, "pipeline.md").Split("## More than one Java version")[1];
        Assert.Contains("- Java 21 (LTS): Delivery Worker", versions, StringComparison.Ordinal);
        Assert.Contains("- Java 25 (LTS): API Gateway, Notification API", versions, StringComparison.Ordinal);
    }

    [Fact]
    public void Setup_follows_an_older_version_when_every_component_records_it()
    {
        CascadeDocument document = Fixtures.Mutate("java-services", json =>
        {
            foreach (string id in (string[])["n-gateway", "n-api", "n-delivery"])
            {
                SetRuntime(json, id, "java-21");
            }
        });

        PlanPackage package = PlanPackageBuilder.Build(document, Both);

        Assert.Contains("java-version: \"21\"", BuildJob(package), StringComparison.Ordinal);
        Assert.DoesNotContain("More than one", Content(package, "pipeline.md"), StringComparison.Ordinal);
    }

    [Fact]
    public void Designs_without_shared_steps_say_nothing_about_them()
    {
        string readme = Content(PlanPackageBuilder.Build(Fixtures.Load("delivery"), Both), "reference/README.md");

        Assert.DoesNotContain("What the build steps expect", readme, StringComparison.Ordinal);
    }

    private static int Count(string text, string value) => text.Split(value).Length - 1;
}
