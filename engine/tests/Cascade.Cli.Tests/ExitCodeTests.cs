using System.Diagnostics;

namespace Cascade.Cli.Tests;

/// <summary>Exit codes and error output of the command line: 0 success, 1 failure, 2 usage error.</summary>
public sealed class ExitCodeTests : IDisposable
{
    private readonly string _folder = Directory.CreateTempSubdirectory("cascade-cli-").FullName;

    public void Dispose() => Directory.Delete(_folder, recursive: true);

    [Theory]
    [InlineData("validate", "{missing}")]
    [InlineData("simulate", "{missing}")]
    [InlineData("plan", "{missing}", "--out", "{folder}/plan.zip")]
    [InlineData("compare", "{missing}", "{missing}")]
    [InlineData("images", "{missing}", "--out", "{folder}/pages.zip")]
    [InlineData("validate", "{folder}")]
    [InlineData("validate", "{folder}/none/missing.cascade.json")]
    [InlineData("rules", "--out", "{folder}/none/rules.json")]
    public async Task A_file_that_cannot_be_used_is_one_error_line(params string[] args)
    {
        (int code, string output, string error) = await Run(args);
        Assert.Equal(1, code);
        Assert.Empty(output);
        Assert.StartsWith("error: ", error, StringComparison.Ordinal);
        Assert.Single(error.Trim().Split('\n'));
    }

    [Fact]
    public async Task A_file_that_is_not_a_design_fails_without_a_stack_trace()
    {
        string path = Path.Combine(_folder, "text.json");
        await File.WriteAllTextAsync(path, "not a design", TestContext.Current.CancellationToken);
        (int code, _, string error) = await Run("validate", path);
        Assert.Equal(1, code);
        Assert.StartsWith("error: ", error, StringComparison.Ordinal);
        Assert.DoesNotContain("   at ", error, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData]
    [InlineData("unknown")]
    [InlineData("plan")]
    [InlineData("compare", "one.json")]
    [InlineData("rules", "--out")]
    public async Task Wrong_arguments_show_the_usage(params string[] args)
    {
        (int code, _, string error) = await Run(args);
        Assert.Equal(2, code);
        Assert.Contains("usage: cascade", error, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Rules_succeed()
    {
        (int code, string output, string error) = await Run("rules");
        Assert.Equal(0, code);
        Assert.StartsWith("{", output.TrimStart(), StringComparison.Ordinal);
        Assert.Empty(error);
    }

    private async Task<(int Code, string Output, string Error)> Run(params string[] args)
    {
        var start = new ProcessStartInfo("dotnet") { RedirectStandardOutput = true, RedirectStandardError = true };
        start.ArgumentList.Add(Path.Combine(AppContext.BaseDirectory, "cascade.dll"));
        foreach (string arg in args)
        {
            start.ArgumentList.Add(arg.Replace("{missing}", Path.Combine(_folder, "missing.cascade.json"), StringComparison.Ordinal)
                .Replace("{folder}", _folder, StringComparison.Ordinal));
        }

        CancellationToken cancel = TestContext.Current.CancellationToken;
        using Process process = Process.Start(start)!;
        Task<string> output = process.StandardOutput.ReadToEndAsync(cancel);
        Task<string> error = process.StandardError.ReadToEndAsync(cancel);
        await process.WaitForExitAsync(cancel);
        return (process.ExitCode, await output, await error);
    }
}
