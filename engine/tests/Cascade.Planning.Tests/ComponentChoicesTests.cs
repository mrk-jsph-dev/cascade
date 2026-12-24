using System.Reflection;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using Cascade.Catalog;
using Cascade.Catalog.Data;
using Cascade.Planning.Package;

namespace Cascade.Planning.Tests;

/// <summary>
/// The catalog's choices for described components (web and mobile apps, functions and managed
/// services): they name real schema capabilities and kinds, and the plan prints them by label with
/// the page they were checked against.
/// </summary>
public sealed class ComponentChoicesTests
{
    private static HashSet<string> DerivedTypeNames(Type marker) =>
        marker.GetCustomAttributes<JsonDerivedTypeAttribute>().Select(a => (string)a.TypeDiscriminator!).ToHashSet(StringComparer.Ordinal);

    private static HashSet<string> EnumNames<T>()
        where T : struct, Enum =>
        typeof(T).GetFields(BindingFlags.Public | BindingFlags.Static)
            .Select(f => f.GetCustomAttribute<JsonStringEnumMemberNameAttribute>()!.Name)
            .ToHashSet(StringComparer.Ordinal);

    [Fact]
    public void Every_group_names_a_schema_capability_and_described_kinds_only()
    {
        HashSet<string> capabilities = EnumNames<CapabilityGroup>();
        HashSet<string> kinds = DerivedTypeNames(typeof(Node));
        string[] described = ["webApp", "mobileApp", "function", "identityProvider", "objectStorage", "cdn", "modelProvider", "modelGateway", "vectorIndex", "agent", "toolServer"];

        Assert.NotEmpty(CatalogSet.Embedded.Dependencies.ComponentChoices);
        foreach (ComponentChoiceGroup group in CatalogSet.Embedded.Dependencies.ComponentChoices)
        {
            Assert.Contains(group.Capability, capabilities);
            Assert.All(group.AppliesTo, kind => Assert.Contains(kind, kinds));
            Assert.All(group.AppliesTo, kind => Assert.Contains(kind, described));
        }

        // Every described kind but custom (which can be anything) has at least one choice.
        Assert.Equal(described.Order(StringComparer.Ordinal), CatalogSet.Embedded.Dependencies.ComponentChoices.SelectMany(g => g.AppliesTo).Distinct().Order(StringComparer.Ordinal));
    }

    [Fact]
    public void The_plan_names_a_component_choice_by_label_with_its_source()
    {
        PlanPackage package = PlanPackageBuilder.Build(Fixtures.Mutate("simple-ready", json =>
        {
            json["nodes"]!.AsArray().Add(new JsonObject { ["kind"] = "webApp", ["id"] = "n-web", ["name"] = "Web", ["slug"] = "web", ["spec"] = new JsonObject(), ["sim"] = new JsonObject() });
            json["design"]!["technologies"]!.AsArray().Add(new JsonObject
            {
                ["id"] = "tech-web",
                ["capability"] = "language-framework",
                ["scope"] = new JsonObject { ["level"] = "component", ["targetId"] = "n-web" },
                ["choice"] = "react",
                ["decision"] = new JsonObject { ["status"] = "confirmed", ["source"] = "user" },
            });
        }));

        string stack = package.Files.Single(f => f.Path == "technology-stack.md").Content;
        Assert.Contains("| T1 | Language and framework | Web | React 19 | Confirmed |", stack, StringComparison.Ordinal);
        Assert.Contains("- **T1** Source: https://react.dev/versions (checked 2026-12-24)", stack, StringComparison.Ordinal);
    }
}
