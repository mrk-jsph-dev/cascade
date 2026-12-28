using System.Text;

namespace Cascade.Planning.References;

/// <summary>
/// The content of a Terraform file or block, laid out as <c>terraform fmt</c> does: two spaces per
/// level, and the equals signs of consecutive one-line arguments aligned. An argument whose value
/// takes several lines is not aligned and ends the group before it.
/// </summary>
internal sealed class HclBody
{
    private readonly List<(string? Name, string Text)> _lines = [];

    /// <summary>Whether nothing was added.</summary>
    public bool IsEmpty => _lines.Count == 0;

    /// <summary>An argument. <paramref name="expression"/> is Terraform source, not text.</summary>
    public HclBody Set(string name, string expression)
    {
        _lines.Add((name, expression));
        return this;
    }

    /// <summary>An argument with an object value, one entry per line.</summary>
    public HclBody SetObject(string name, Action<HclBody> content, string open = "{", string close = "}")
    {
        _lines.Add((name, $"{open}\n{Nested(content)}{close}"));
        return this;
    }

    /// <summary>A nested or top-level block; <paramref name="header"/> is its type and labels.</summary>
    public HclBody Block(string header, Action<HclBody> content)
    {
        string body = Nested(content);
        _lines.Add((null, body.Length == 0 ? header + " {}" : $"{header} {{\n{body}}}"));
        return this;
    }

    /// <summary>A resource block followed by an empty line, for the top level of a file.</summary>
    public HclBody Resource(string type, string name, Action<HclBody> content) => Block($"resource \"{type}\" \"{name}\"", content).Blank();

    /// <summary>A comment line.</summary>
    public HclBody Comment(string text)
    {
        _lines.Add((null, "# " + HclText.Comment(text)));
        return this;
    }

    /// <summary>An empty line.</summary>
    public HclBody Blank()
    {
        _lines.Add((null, string.Empty));
        return this;
    }

    /// <summary>The text, ending in one line break unless it is empty.</summary>
    public override string ToString()
    {
        var builder = new StringBuilder();
        for (int i = 0; i < _lines.Count;)
        {
            int end = i;
            int width = 0;
            while (end < _lines.Count && _lines[end].Name is { } name && !_lines[end].Text.Contains('\n', StringComparison.Ordinal))
            {
                width = Math.Max(width, name.Length);
                end++;
            }

            for (; i < end; i++)
            {
                builder.Append(_lines[i].Name!.PadRight(width)).Append(" = ").Append(_lines[i].Text).Append('\n');
            }

            if (i < _lines.Count)
            {
                (string? name, string text) = _lines[i++];
                builder.Append(name is null ? string.Empty : name + " = ").Append(text).Append('\n');
            }
        }

        return builder.Length == 0 ? string.Empty : builder.ToString().TrimEnd('\n') + "\n";
    }

    // Values hold no line break of their own (HclText.String removes them), so every line can be indented.
    private static string Nested(Action<HclBody> content)
    {
        var body = new HclBody();
        content(body);
        var builder = new StringBuilder();
        foreach (string line in body.ToString().Split('\n').SkipLast(1))
        {
            builder.Append(line.Length == 0 ? string.Empty : "  ").Append(line).Append('\n');
        }

        return builder.ToString();
    }
}
