namespace Cascade.Planning.Tests;

/// <summary>Finds a whole design by name: one the gallery offers, or one kept as a fixture.</summary>
internal static class TemplateFiles
{
    /// <summary>The path of the design's document next to the test assembly.</summary>
    public static string Find(string name)
    {
        string offered = Path.Combine(AppContext.BaseDirectory, "templates", name + ".cascade.json");
        return File.Exists(offered) ? offered : Path.Combine(AppContext.BaseDirectory, "fixtures", "designs", name + ".cascade.json");
    }
}
