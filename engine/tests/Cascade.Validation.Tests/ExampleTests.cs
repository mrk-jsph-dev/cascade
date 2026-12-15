using System.Text.Json;

namespace Cascade.Validation.Tests;

public sealed class ExampleTests
{
    public static TheoryData<string> Names => Examples.Names();

    [Theory]
    [MemberData(nameof(Names))]
    public void Curated_examples_have_no_issues(string name)
    {
        ValidationReport report = ArchitectureValidator.Validate(Examples.Load(name));

        Assert.Empty(report.Issues.Select(i => $"{i.Code} {i.Target.Path}: {i.Message}"));
    }

    [Theory]
    [MemberData(nameof(Names))]
    public void Validation_is_deterministic(string name)
    {
        string first = JsonSerializer.Serialize(ArchitectureValidator.Validate(Examples.Load(name)), ValidationJsonContext.Default.ValidationReport);
        string second = JsonSerializer.Serialize(ArchitectureValidator.Validate(Examples.Load(name)), ValidationJsonContext.Default.ValidationReport);

        Assert.Equal(first, second);
    }
}
