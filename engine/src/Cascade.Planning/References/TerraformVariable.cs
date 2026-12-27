namespace Cascade.Planning.References;

/// <summary>An input variable of the Terraform files.</summary>
/// <param name="Name">Variable name.</param>
/// <param name="Type">Terraform type: "string", "number" or "list(string)".</param>
/// <param name="Description">What the value is, for the file and the README.</param>
internal sealed record TerraformVariable(string Name, string Type, string Description)
{
    /// <summary>
    /// Whether the value is a password. It is then ephemeral, so Terraform keeps it out of the plan and
    /// the state, and it can only be passed to write-only arguments.
    /// </summary>
    public bool Secret { get; init; }

    /// <summary>The default, as Terraform source; null for every value the design does not give.</summary>
    public string? Default { get; init; }

    /// <summary>The condition a value must meet, as Terraform source, when the service accepts only some.</summary>
    public string? Condition { get; init; }

    /// <summary>What to use instead, shown when <see cref="Condition"/> is not met.</summary>
    public string? ConditionMessage { get; init; }

    /// <summary>The reference to the variable.</summary>
    public string Reference => "var." + Name;

    /// <summary>The environment variable Terraform reads the value from.</summary>
    public string EnvironmentVariable => "TF_VAR_" + Name;
}
