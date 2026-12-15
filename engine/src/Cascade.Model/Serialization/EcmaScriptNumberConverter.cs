using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Cascade.Model.Serialization;

/// <summary>
/// Writes doubles in the format of ECMAScript's Number::toString (what JSON.stringify produces),
/// so documents serialized here are byte-identical to those written by the web app.
/// </summary>
/// <remarks>
/// .NET and JavaScript agree on the digits (both emit the shortest string that round-trips) but
/// not on notation: .NET writes 1E-07 and 1E+21 where JavaScript writes 1e-7 and 1e+21, and the
/// thresholds for switching to exponent notation differ.
/// </remarks>
internal sealed class EcmaScriptNumberConverter : JsonConverter<double>
{
    public override double Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        return reader.GetDouble();
    }

    public override void Write(Utf8JsonWriter writer, double value, JsonSerializerOptions options)
    {
        writer.WriteRawValue(Format(value), skipInputValidation: true);
    }

    /// <summary>Formats a finite double as ECMAScript's Number::toString does.</summary>
    internal static string Format(double value)
    {
        if (!double.IsFinite(value))
        {
            throw new JsonException($"JSON cannot represent {value}.");
        }

        // Covers -0, which JavaScript also prints as "0".
        if (value == 0)
        {
            return "0";
        }

        // "R" yields the shortest round-tripping digits, e.g. "0.005", "33.3", "1E-07", "1.5E+22".
        string text = value.ToString("R", CultureInfo.InvariantCulture);
        bool negative = text[0] == '-';
        if (negative)
        {
            text = text[1..];
        }

        int exponentIndex = text.IndexOf('E', StringComparison.Ordinal);
        int exponent = exponentIndex < 0 ? 0 : int.Parse(text.AsSpan(exponentIndex + 1), NumberStyles.AllowLeadingSign, CultureInfo.InvariantCulture);
        string mantissa = exponentIndex < 0 ? text : text[..exponentIndex];
        int dot = mantissa.IndexOf('.', StringComparison.Ordinal);
        string integerPart = dot < 0 ? mantissa : mantissa[..dot];
        string allDigits = dot < 0 ? mantissa : integerPart + mantissa[(dot + 1)..];

        // ECMAScript form: value = digits × 10^(n − k), where digits has k significant digits and
        // no leading or trailing zeros.
        string trimmedStart = allDigits.TrimStart('0');
        int n = integerPart.Length + exponent - (allDigits.Length - trimmedStart.Length);
        string digits = trimmedStart.TrimEnd('0');
        int k = digits.Length;

        string result;
        if (k <= n && n <= 21)
        {
            result = digits + new string('0', n - k);
        }
        else if (0 < n && n <= 21)
        {
            result = $"{digits[..n]}.{digits[n..]}";
        }
        else if (-6 < n && n <= 0)
        {
            result = $"0.{new string('0', -n)}{digits}";
        }
        else
        {
            int e = n - 1;
            string sign = e < 0 ? "-" : "+";
            string significand = k == 1 ? digits : $"{digits[0]}.{digits[1..]}";
            result = $"{significand}e{sign}{Math.Abs(e).ToString(CultureInfo.InvariantCulture)}";
        }

        return negative ? "-" + result : result;
    }
}
