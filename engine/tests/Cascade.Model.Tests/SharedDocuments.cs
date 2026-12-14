namespace Cascade.Model.Tests;

/// <summary>Documents from packages/model, copied to the test output directory.</summary>
internal static class SharedDocuments
{
    private static readonly string Root = Path.Combine(AppContext.BaseDirectory, "documents");

    /// <summary>Relative paths of every current-version document (older-version fixtures excluded).</summary>
    public static TheoryData<string> Current()
    {
        var data = new TheoryData<string>();
        foreach (string path in Directory.EnumerateFiles(Root, "*.cascade.json", SearchOption.AllDirectories)
                     .Where(path => !Path.GetFileName(path).Contains(".v", StringComparison.Ordinal))
                     .Select(path => Path.GetRelativePath(Root, path).Replace('\\', '/'))
                     .Order(StringComparer.Ordinal))
        {
            data.Add(path);
        }

        return data;
    }

    public static string Read(string relativePath)
    {
        return File.ReadAllText(Path.Combine(Root, relativePath));
    }
}
