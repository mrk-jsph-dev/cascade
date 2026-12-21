using Cascade.Model.Serialization;

namespace Cascade.Planning.Tests;

/// <summary>
/// The landing page's example architecture (a JSON copy of apps/web/app/landing/exampleDocument.ts,
/// kept identical by tests/unit/landing/exampleDocument.test.ts): exactly what validation reports
/// for it, so a change to the example cannot alter its validation result unnoticed.
/// </summary>
public sealed class LandingExampleTests
{
    private static CascadeDocument Load() =>
        CascadeDocumentSerializer.Deserialize(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "landing", "landing-example.cascade.json")));

    [Fact]
    public void Validation_reports_only_the_missing_traffic_source_and_the_expected_warnings()
    {
        ValidationReport report = ArchitectureValidator.Validate(Load());

        // The example is an illustration with no traffic source, so its scenario sends no traffic;
        // the model itself has no errors.
        Assert.Equal(
            ["CAS-E101 Simulation"],
            report.Issues.Where(i => i.Severity == IssueSeverity.Error).Select(i => $"{i.Code} {i.Scope}"));
        Assert.Equal(
            ["CAS-W002", "CAS-W002", "CAS-W004", "CAS-W004", "CAS-W004", "CAS-W005", "CAS-W005"],
            report.Issues.Where(i => i.Severity == IssueSeverity.Warning).Select(i => i.Code).Order(StringComparer.Ordinal));
        Assert.Equal(0, report.Counts.Infos);
    }
}
