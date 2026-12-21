namespace Cascade.Planning.References;

/// <summary>A parameter of the Bicep template, which the parameters file reads from an environment variable.</summary>
/// <param name="Name">Bicep parameter name.</param>
/// <param name="Type">"string" or "int".</param>
/// <param name="Description">What the value is, for the template and the README.</param>
/// <param name="Secure">Whether the value is a secret (a <c>@secure()</c> parameter, read from a repository secret).</param>
internal sealed record TemplateParameter(string Name, string Type, string Description, bool Secure = false)
{
    /// <summary>Allowed values, when the service accepts only some.</summary>
    public IReadOnlyList<string>? Allowed { get; init; }

    /// <summary>Smallest accepted integer.</summary>
    public int? MinValue { get; init; }

    /// <summary>Largest accepted integer.</summary>
    public int? MaxValue { get; init; }

    /// <summary>Shortest accepted string.</summary>
    public int? MinLength { get; init; }

    /// <summary>Longest accepted string.</summary>
    public int? MaxLength { get; init; }

    /// <summary>The environment variable the parameters file reads.</summary>
    public string EnvironmentVariable => BicepText.EnvironmentVariable(Name);
}
