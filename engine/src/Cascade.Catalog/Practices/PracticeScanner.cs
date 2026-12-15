using System.Text.RegularExpressions;

namespace Cascade.Catalog.Practices;

/// <summary>
/// Checks generated files against the pattern-based entries of the practices baseline. The same
/// scanner runs in engine tests, in the CLI and in the generated-project CI matrix, so a forbidden
/// pattern cannot pass in one place and fail in another.
/// </summary>
public static class PracticeScanner
{
    // Bounds the cost of any catalog pattern on adversarial input; generated files are small.
    private static readonly TimeSpan MatchTimeout = TimeSpan.FromSeconds(2);

    /// <summary>Scans files given as (forward-slash path, text) pairs.</summary>
    /// <returns>Findings ordered by practice, then path and line.</returns>
    public static IReadOnlyList<PracticeFinding> Scan(PracticesBaseline baseline, IEnumerable<(string Path, string Content)> files)
    {
        ArgumentNullException.ThrowIfNull(baseline);
        ArgumentNullException.ThrowIfNull(files);
        List<(string Path, string Content)> all = [.. files];
        var findings = new List<PracticeFinding>();
        foreach (Practice practice in baseline.Practices)
        {
            PracticeCheck check = practice.Check;
            if (check.Type == PracticeCheckType.Ci)
            {
                continue;
            }

            var regex = new Regex(check.Pattern!, RegexOptions.CultureInvariant, MatchTimeout);
            List<(string Path, string Content)> selected = [.. all.Where(f => check.Files!.Any(glob => MatchesGlob(FileName(f.Path), glob)))];
            if (check.Type == PracticeCheckType.ForbiddenPattern)
            {
                foreach ((string path, string content) in selected)
                {
                    foreach (Match match in regex.Matches(content))
                    {
                        findings.Add(new PracticeFinding(practice.Id, path, LineOf(content, match.Index), $"Forbidden: {practice.Text}"));
                    }
                }
            }
            else if (selected.Count > 0 && !selected.Any(f => regex.IsMatch(f.Content)))
            {
                findings.Add(new PracticeFinding(practice.Id, null, 0, $"Required: {practice.Text}"));
            }
        }

        return [.. findings
            .OrderBy(f => f.PracticeId, StringComparer.Ordinal)
            .ThenBy(f => f.Path, StringComparer.Ordinal)
            .ThenBy(f => f.Line)];
    }

    /// <summary>Matches a file name against a glob whose only wildcard is <c>*</c> (any run of characters).</summary>
    internal static bool MatchesGlob(string fileName, string glob)
    {
        string[] parts = glob.Split('*');
        if (parts.Length == 1)
        {
            return string.Equals(fileName, glob, StringComparison.Ordinal);
        }

        if (!fileName.StartsWith(parts[0], StringComparison.Ordinal) || !fileName.EndsWith(parts[^1], StringComparison.Ordinal)
            || fileName.Length < parts[0].Length + parts[^1].Length)
        {
            return false;
        }

        int position = parts[0].Length;
        int end = fileName.Length - parts[^1].Length;
        for (int i = 1; i < parts.Length - 1; i++)
        {
            int found = fileName.IndexOf(parts[i], position, end - position, StringComparison.Ordinal);
            if (found < 0)
            {
                return false;
            }

            position = found + parts[i].Length;
        }

        return true;
    }

    private static string FileName(string path) => path[(path.LastIndexOf('/') + 1)..];

    private static int LineOf(string content, int index)
    {
        int line = 1;
        for (int i = 0; i < index; i++)
        {
            if (content[i] == '\n')
            {
                line++;
            }
        }

        return line;
    }
}
