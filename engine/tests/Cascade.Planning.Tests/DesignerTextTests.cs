using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using System.Xml.Linq;
using Cascade.Model.Serialization;
using Cascade.Planning.Package;

namespace Cascade.Planning.Tests;

/// <summary>
/// Every text of the shared designer-text list (names and descriptions that read like Markdown,
/// HTML, Mermaid or instructions) stays text in each format the plan writes: Markdown, Mermaid and SVG.
/// </summary>
public sealed partial class DesignerTextTests
{
    // Even the widest letters leave room for this many on a card.
    private const int MinShownLetters = 12;
    private const string MarkdownCharacters = "\\`*_[]<>#|!&~";

    internal static readonly string[] Texts = JsonSerializer.Deserialize<string[]>(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "fixtures", "designer-text.json")))!;

    public static TheoryData<string> All() => [.. Texts];

    // Names are one line, so a text with a control character can only be a description.
    public static TheoryData<string> Names() => [.. Texts.Where(t => !t.Any(char.IsControl))];

    [Fact]
    public void The_list_covers_every_character_with_meaning_in_markdown()
    {
        string all = string.Concat(Texts);
        Assert.All(MarkdownCharacters, c => Assert.Contains(c, all));
    }

    [Theory]
    [MemberData(nameof(All))]
    public void Every_text_is_used_by_a_generated_design_and_never_reaches_its_markdown_unescaped(string text)
    {
        int used = 0;
        int written = 0;
        foreach (string file in Directory.GetFiles(Path.Combine(AppContext.BaseDirectory, "fixtures", "generated"), "*.cascade.json"))
        {
            string json = File.ReadAllText(file);
            if (!Strings(JsonNode.Parse(json)).Any(s => s.Contains(text, StringComparison.Ordinal)))
            {
                continue;
            }

            used++;
            foreach (PlanFile plan in PlanPackageBuilder.Build(CascadeDocumentSerializer.Deserialize(json)).Files.Where(f => f.Path.EndsWith(".md", StringComparison.Ordinal)))
            {
                string prose = Prose(plan.Content);
                AssertNotRaw(text, prose, $"{Path.GetFileName(file)}/{plan.Path}");
                written += prose.Contains(MarkdownText.Text(text).Trim(), StringComparison.Ordinal) ? 1 : 0;
            }
        }

        Assert.True(used > 0, "no generated design uses this text");
        Assert.True(written > 0, "no plan writes this text");
    }

    [Theory]
    [InlineData("1. Write", @"1\. Write")]
    [InlineData("23) Write", @"23\) Write")]
    [InlineData("  - Write", @"\- Write")]
    [InlineData("+ Write", @"\+ Write")]
    [InlineData("---", @"\---")]
    [InlineData("Write 1. first - then", "Write 1. first - then")]
    [InlineData("2026 plan", "2026 plan")]
    public void A_paragraph_of_designer_text_never_starts_a_list_or_rule(string text, string expected)
    {
        Assert.Equal(expected, MarkdownText.Block(text));
    }

    [Theory]
    [MemberData(nameof(Names))]
    public void A_component_name_stays_text_in_markdown_mermaid_and_svg(string text)
    {
        PlanPackage package = PlanPackageBuilder.Build(Fixtures.Mutate("ai-assistant", json =>
            json["nodes"]!.AsArray().Single(n => (string?)n!["id"] == "n-agent")!["name"] = text));

        string design = package.Files.Single(f => f.Path == "technical-design.md").Content;
        string row = design.Split('\n').First(l => l.Contains("| AI agent |", StringComparison.Ordinal));
        Assert.Equal(5, UnescapedPipe().Count(row));
        AssertNotRaw(text, Prose(design), "technical-design.md");
        foreach (PlanFile file in package.Files.Where(f => f.Path.EndsWith(".md", StringComparison.Ordinal)))
        {
            AssertTablesKeepTheirColumns(file);
        }

        // Mermaid reads "#35;" as the character with that code, so decoding the label gives the name back.
        string chart = package.Files.Single(f => f.Path == "architecture-diagrams.md").Content;
        string label = Assert.Single(chart.Split('\n'), l => l.EndsWith("<br/>AI agent\"]", StringComparison.Ordinal));
        string encoded = label[(label.IndexOf('"', StringComparison.Ordinal) + 1)..label.LastIndexOf("<br/>", StringComparison.Ordinal)];
        Assert.DoesNotMatch("[\"`<>%\\[\\]{}|]", encoded);
        Assert.Equal(text, MermaidCode().Replace(encoded, m => char.ConvertFromUtf32(int.Parse(m.Groups[1].Value, System.Globalization.CultureInfo.InvariantCulture))));

        XDocument svg = XDocument.Parse(package.Files.First(f => f.Path.EndsWith(".svg", StringComparison.Ordinal)).Content);
        // A long name is cut to fit the card, never changed.
        Assert.Contains(
            svg.Descendants().Where(e => e.Name.LocalName == "text").Select(e => e.Value),
            shown => shown == text || (shown.EndsWith('…') && shown.Length > MinShownLetters && text.StartsWith(shown[..^1], StringComparison.Ordinal)));
        Assert.DoesNotContain(svg.Descendants(), e => e.Name.LocalName is "script" or "b" or "a");
    }

    // Texts without a special character may stand as they are; the generated-design tests check that
    // those start a line only below the data rule. A backslash before the text means its first character is escaped.
    // The characters are listed here, not taken from the escaping code this checks.
    private static void AssertNotRaw(string text, string prose, string where)
    {
        if (text.Any(MarkdownCharacters.Contains))
        {
            Assert.False(Regex.IsMatch(prose, @"(?<!\\)" + Regex.Escape(text)), $"{where} holds the raw text: {text}");
        }
    }

    // A row with a different number of cells than its header would have been split by the text.
    private static void AssertTablesKeepTheirColumns(PlanFile file)
    {
        int columns = 0;
        foreach (string line in Prose(file.Content).Split('\n'))
        {
            bool row = line.StartsWith('|');
            int pipes = row ? UnescapedPipe().Count(line) : 0;
            Assert.True(!row || columns is 0 || pipes == columns, $"{file.Path} has a table row with other columns than its header: {line}");
            columns = pipes;
        }
    }

    // The document without its fenced blocks, whose lines follow the rules of the fenced format.
    internal static string Prose(string markdown) => Fence().Replace(markdown, string.Empty);

    // A text without a Markdown character or a leading list marker needs no escape, so it is written as typed.
    internal static bool IsPlainWords(string text) => !text.Any(MarkdownCharacters.Contains) && !LeadingListMarker().IsMatch(text);

    private static IEnumerable<string> Strings(JsonNode? node) => node switch
    {
        JsonObject o => o.SelectMany(p => Strings(p.Value)),
        JsonArray a => a.SelectMany(Strings),
        JsonValue v when v.TryGetValue(out string? s) => [s],
        _ => [],
    };

    [GeneratedRegex(@"^```[\s\S]*?^```$", RegexOptions.Multiline)]
    private static partial Regex Fence();

    [GeneratedRegex(@"^\d*[.)+-]")]
    private static partial Regex LeadingListMarker();

    [GeneratedRegex(@"(?<!\\)\|")]
    private static partial Regex UnescapedPipe();

    [GeneratedRegex(@"#(\d+);")]
    private static partial Regex MermaidCode();
}
