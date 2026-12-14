using Cascade.Model.Serialization;

namespace Cascade.Model.Tests;

public sealed class EcmaScriptFormattingTests
{
    // Expected strings are what JavaScript's String(number) / JSON.stringify produce.
    [Theory]
    [InlineData(0.0, "0")]
    [InlineData(1.0, "1")]
    [InlineData(100.0, "100")]
    [InlineData(-2.5, "-2.5")]
    [InlineData(0.005, "0.005")]
    [InlineData(33.3, "33.3")]
    [InlineData(0.1 + 0.2, "0.30000000000000004")]
    [InlineData(0.000001, "0.000001")]
    [InlineData(1e-7, "1e-7")]
    [InlineData(1.5e-7, "1.5e-7")]
    [InlineData(123456789012345680000.0, "123456789012345680000")]
    [InlineData(1e21, "1e+21")]
    [InlineData(1.2345e22, "1.2345e+22")]
    [InlineData(4294967295.0, "4294967295")]
    [InlineData(double.Epsilon, "5e-324")]
    [InlineData(double.MaxValue, "1.7976931348623157e+308")]
    public void Formats_numbers_like_javascript(double value, string expected)
    {
        Assert.Equal(expected, EcmaScriptNumberConverter.Format(value));
    }

    [Fact]
    public void Formats_negative_zero_as_zero()
    {
        Assert.Equal("0", EcmaScriptNumberConverter.Format(-0.0));
    }

    [Theory]
    [InlineData(double.NaN)]
    [InlineData(double.PositiveInfinity)]
    public void Rejects_values_json_cannot_represent(double value)
    {
        Assert.Throws<System.Text.Json.JsonException>(() => EcmaScriptNumberConverter.Format(value));
    }

    [Theory]
    [InlineData("\"plain\"", "\"plain\"")]
    [InlineData("\"\\uD83D\\uDE80\"", "\"\U0001F680\"")]
    [InlineData("\"\\u2028\\u2029\"", "\"\u2028\u2029\"")]
    [InlineData("\"\\u007F\"", "\"\u007F\"")]
    [InlineData("\"\\u0001\\u001F\"", "\"\\u0001\\u001f\"")]
    [InlineData("\"\\u0008\\u000C\"", "\"\\b\\f\"")]
    [InlineData("\"\\uD800x\"", "\"\\ud800x\"")]
    [InlineData("\"\\uDC00\"", "\"\\udc00\"")]
    [InlineData("\"a\\\\u0041\"", "\"a\\\\u0041\"")]
    [InlineData("\"\\\"\\n\\t\"", "\"\\\"\\n\\t\"")]
    public void Rewrites_escapes_to_json_stringify_form(string systemTextJson, string expected)
    {
        Assert.Equal(expected, EcmaScriptEscaping.Normalize(systemTextJson));
    }
}
