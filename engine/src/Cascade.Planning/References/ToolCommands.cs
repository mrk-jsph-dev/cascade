namespace Cascade.Planning.References;

/// <summary>
/// The commands of the shared build, test and audit steps, and what each expects in the repository.
/// </summary>
internal static class ToolCommands
{
    /// <summary>The file `uv export` writes for the audit, because pip-audit does not read uv.lock.</summary>
    private const string ExportedRequirements = "requirements-audit.txt";

    /// <summary>The shell commands of a step, in order.</summary>
    /// <param name="action">Build, test or audit.</param>
    /// <param name="tool">The build tool.</param>
    /// <param name="installed">Tools whose dependencies an earlier step of the same job installed; this step adds its own.</param>
    public static IReadOnlyList<string> For(PipelineAction action, PipelineTool tool, HashSet<PipelineTool> installed)
    {
        if (action == PipelineAction.Audit)
        {
            return Audit(tool);
        }

        string? install = tool switch
        {
            PipelineTool.Npm => "npm ci",
            PipelineTool.Pnpm => "pnpm install --frozen-lockfile",
            PipelineTool.Pip => "python -m pip install -r requirements.txt",
            PipelineTool.Uv => "uv sync --locked",
            _ => null, // Maven and Gradle resolve dependencies while they build.
        };
        string? run = (action, tool) switch
        {
            (PipelineAction.Build, PipelineTool.Npm) => "npm run build",
            (PipelineAction.Build, PipelineTool.Pnpm) => "pnpm run build",
            (PipelineAction.Build, PipelineTool.Pip or PipelineTool.Uv) => null,
            (PipelineAction.Build, PipelineTool.Maven) => "mvn --batch-mode -DskipTests package",
            (PipelineAction.Build, PipelineTool.Gradle) => "./gradlew assemble",
            (PipelineAction.Test, PipelineTool.Npm) => "npm test",
            (PipelineAction.Test, PipelineTool.Pnpm) => "pnpm test",
            (PipelineAction.Test, PipelineTool.Pip) => "python -m pytest",
            (PipelineAction.Test, PipelineTool.Uv) => "uv run pytest",
            (PipelineAction.Test, PipelineTool.Maven) => "mvn --batch-mode test",
            (PipelineAction.Test, PipelineTool.Gradle) => "./gradlew test",
            _ => throw new InvalidOperationException($"No command for {action} with {tool}."),
        };

        // A step that only installs always says so, or it would have no command at all.
        bool first = installed.Add(tool);
        return [.. new[] { first || run is null ? install : null, run }.OfType<string>()];
    }

    /// <summary>What the repository must contain for the tool's steps, as one sentence per point.</summary>
    /// <param name="tool">The build tool.</param>
    /// <param name="actions">The actions the pipeline uses with it.</param>
    public static IEnumerable<string> Expectations(PipelineTool tool, IReadOnlySet<PipelineAction> actions)
    {
        bool builds = actions.Contains(PipelineAction.Build);
        bool tests = actions.Contains(PipelineAction.Test);
        bool audits = actions.Contains(PipelineAction.Audit);
        string scripts = (builds, tests) switch
        {
            (true, true) => " with build and test scripts",
            (true, false) => " with a build script",
            (false, true) => " with a test script",
            _ => string.Empty,
        };
        switch (tool)
        {
            case PipelineTool.Npm:
                yield return $"package.json{scripts}, and package-lock.json.";
                break;
            case PipelineTool.Pnpm:
                yield return $"package.json{scripts} and a packageManager field that names pnpm 11 or later, and pnpm-lock.yaml.";
                break;
            case PipelineTool.Pip:
                yield return tests ? "requirements.txt, which also lists pytest." : "requirements.txt.";
                break;
            case PipelineTool.Uv:
                yield return tests ? "pyproject.toml, with pytest as a development dependency, and uv.lock." : "pyproject.toml and uv.lock.";
                break;
            case PipelineTool.Maven:
                yield return "pom.xml. Maven itself comes with GitHub's Ubuntu runner.";
                break;
            case PipelineTool.Gradle:
                yield return audits ? "the Gradle wrapper (gradlew), and gradle.lockfile, which needs dependency locking turned on." : "the Gradle wrapper (gradlew).";
                break;
            default:
                throw new InvalidOperationException($"Unexpected build tool {tool}.");
        }

        if (audits && tool is (PipelineTool.Pip or PipelineTool.Uv))
        {
            yield return "The dependency check downloads pip-audit when it runs.";
        }

        if (audits && tool is (PipelineTool.Maven or PipelineTool.Gradle))
        {
            yield return "The dependency check runs OSV-Scanner in a container, so the runner needs Docker.";
        }
    }

    private static IReadOnlyList<string> Audit(PipelineTool tool) => tool switch
    {
        PipelineTool.Npm => ["npm audit"],
        PipelineTool.Pnpm => ["pnpm audit"],
        PipelineTool.Pip => ["pipx run pip-audit -r requirements.txt"],
        PipelineTool.Uv =>
        [
            $"uv export --quiet --locked --no-emit-project --output-file {ExportedRequirements}",
            $"uvx pip-audit --disable-pip --require-hashes -r {ExportedRequirements}",
        ],
        PipelineTool.Maven => [Scan("pom.xml")],
        PipelineTool.Gradle => [Scan("gradle.lockfile")],
        _ => throw new InvalidOperationException($"Unexpected build tool {tool}."),
    };

    private static string Scan(string file) =>
        $"docker run --rm --volume \"$PWD:/src:ro\" --workdir /src {QualifiedHosting.OsvScannerImage} scan source --lockfile {file}";
}
