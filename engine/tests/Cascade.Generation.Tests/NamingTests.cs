using Cascade.Generation.Naming;

namespace Cascade.Generation.Tests;

public sealed class NamingTests
{
    [Theory]
    [InlineData("E-commerce Platform", "e-commerce-platform")]
    [InlineData("  Flash   Sale!! ", "flash-sale")]
    [InlineData("2026 Plan", "x-2026-plan")]
    [InlineData("!!!", "fallback")]
    public void Slugs_keep_letters_and_digits(string text, string slug)
    {
        Assert.Equal(slug, Names.SlugFromText(text, "fallback"));
    }

    [Theory]
    [InlineData("order-service", "OrderService")]
    [InlineData("api-gateway-2", "ApiGateway2")]
    public void Slugs_become_pascal_case_identifiers(string slug, string name)
    {
        Assert.Equal(name, Names.FromSlug(slug));
    }

    [Theory]
    [InlineData("PlaceOrder", "place-order")]
    [InlineData("GetHTTPStatus", "get-httpstatus")]
    public void Pascal_case_becomes_kebab_case(string name, string kebab)
    {
        Assert.Equal(kebab, Names.KebabFromPascal(name));
    }

    [Fact]
    public void Free_text_is_escaped_for_each_target_format()
    {
        const string text = "A & B <c> \"d\" # [e]\nf";

        Assert.Equal("A &amp; B &lt;c&gt; \"d\" # [e] f", Escape.Xml(text));
        Assert.Equal("A & B <c> \\\"d\\\" # [e]\\nf", Escape.CSharpString(text));
        Assert.Equal("\"A & B <c> \\\"d\\\" # [e]\\nf\"", Escape.YamlString(text));
        Assert.Equal("A & B \\<c\\> \"d\" \\# \\[e\\] f", Escape.Markdown(text));
    }
}
