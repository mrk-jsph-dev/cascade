using System.Globalization;
using Cascade.Planning.Package;

namespace Cascade.Planning.References;

/// <summary>
/// Writes the Terraform files for the hosted components of one cloud. Names derive from a required
/// <c>name_prefix</c> and the component slugs. Images, ports, sizes, versions, regions and networks are
/// required variables without defaults, because the design does not give them. Output depends only on
/// the document, in its order.
/// </summary>
internal abstract class TerraformWriter
{
    /// <summary>Longest <c>name_prefix</c>. Name limits below leave room for it and a hyphen.</summary>
    protected const int PrefixMaxLength = 12;

    protected const int PrefixMinLength = 3;

    private readonly IReadOnlyList<TerraformComponent> _components;
    private readonly HashSet<string> _identifiers = new(StringComparer.Ordinal) { "this" };
    private readonly HashSet<string> _variableNames = new(StringComparer.Ordinal);
    private readonly Dictionary<string, HashSet<string>> _names = new(StringComparer.Ordinal);
    private readonly HashSet<string> _done = new(StringComparer.Ordinal);
    private readonly List<TerraformVariable> _variables = [];
    private readonly List<string> _notes = [];
    private readonly List<string> _leftOut;

    protected TerraformWriter(CascadeDocument document, IReadOnlyList<TerraformComponent> components, IReadOnlyList<string> leftOut)
    {
        Document = document;
        _components = components;
        _leftOut = [.. leftOut];
    }

    protected CascadeDocument Document { get; }

    /// <summary>The resources, for main.tf.</summary>
    protected HclBody Main { get; } = new();

    protected HclBody Outputs { get; } = new();

    /// <summary>The writer for <paramref name="target"/>.</summary>
    public static TerraformWriter For(DeliveryTarget target, CascadeDocument document, IReadOnlyList<TerraformComponent> components, IReadOnlyList<string> leftOut) => target switch
    {
        DeliveryTarget.Aws => new AwsTerraform(document, components, leftOut),
        DeliveryTarget.Gcp => new GcpTerraform(document, components, leftOut),
        DeliveryTarget.Azure => new AzureTerraform(document, components, leftOut),
        _ => throw new ArgumentOutOfRangeException(nameof(target)),
    };

    public TerraformFiles Write()
    {
        WriteSharedVariables();
        Variable(new TerraformVariable("name_prefix", "string", "Prefix of every resource name. Some names must be unique across all customers of the cloud.")
        {
            Condition = $"length(var.name_prefix) >= {PrefixMinLength} && length(var.name_prefix) <= {PrefixMaxLength} && can(regex(\"^[a-z][a-z0-9]*(-[a-z0-9]+)*$\", var.name_prefix))",
            ConditionMessage = $"Use {PrefixMinLength} to {PrefixMaxLength} lowercase letters, digits and single hyphens, starting with a letter.",
        });
        foreach (TerraformComponent component in _components)
        {
            WriteComponent(component, Unique(HclText.Identifier(component.Node.Slug)));
        }

        WriteLastNotes();
        (string provider, string version) = Provider;
        var terraform = new HclBody()
            .Comment($"Example Terraform files for the design \"{Document.Name}\".")
            .Comment("They are examples to adapt and have never been deployed. See reference/README.md.")
            .Block("terraform", b => b
                .Set("required_version", HclText.String(">= " + QualifiedTerraform.MinimumVersion))
                .Blank()
                .Block("required_providers", p => p.SetObject(provider, o => o
                    .Set("source", HclText.String("hashicorp/" + provider))
                    .Set("version", HclText.String("~> " + version)))));
        var providers = new HclBody().Block($"provider \"{provider}\"", WriteProvider);
        List<PlanFile> files =
        [
            File("terraform.tf", terraform),
            File("providers.tf", providers),
            File("variables.tf", WriteVariables()),
            File("main.tf", Main),
        ];
        if (!Outputs.IsEmpty)
        {
            files.Add(File("outputs.tf", Outputs));
        }

        files.Add(File("terraform.tfvars.example", WriteValues()));
        return new TerraformFiles(files, _variables, _notes, _leftOut, StateExample, StateStore);
    }

    /// <summary>The provider's name and the version the files are written for.</summary>
    protected abstract (string Name, string Version) Provider { get; }

    protected abstract string StateExample { get; }

    protected abstract string StateStore { get; }

    protected abstract void WriteProvider(HclBody provider);

    /// <summary>Adds the variables every file set for this cloud needs.</summary>
    protected abstract void WriteSharedVariables();

    /// <summary>Adds the notes that depend on everything written before.</summary>
    protected virtual void WriteLastNotes()
    {
    }

    protected abstract void WriteComponent(TerraformComponent component, string id);

    /// <summary>Adds a variable under a name no other variable has, and returns the reference to it.</summary>
    protected string Variable(TerraformVariable variable)
    {
        string name = Numbered(variable.Name, "_", _variableNames);
        _variables.Add(name == variable.Name ? variable : variable with
        {
            Name = name,
            Condition = variable.Condition?.Replace(variable.Reference, "var." + name, StringComparison.Ordinal),
        });
        return "var." + name;
    }

    /// <summary>A variable several components share; added the first time.</summary>
    protected string SharedVariable(string name, string type, string description)
    {
        if (Once("variable:" + name))
        {
            _variables.Add(new TerraformVariable(name, type, description));
            _variableNames.Add(name);
        }

        return "var." + name;
    }

    /// <summary>A password: an ephemeral variable for a write-only argument, and the number that says it changed.</summary>
    protected (string Value, string Version) Secret(string name, string description, string? condition = null, string? message = null)
    {
        string value = Variable(new TerraformVariable(name, "string", description) { Secret = true, Condition = condition, ConditionMessage = message });
        string version = Variable(new TerraformVariable(value["var.".Length..] + "_version", "number", $"Raise this by 1 whenever {value["var.".Length..]} changes, because Terraform cannot see that it did.") { Default = "1" });
        return (value, version);
    }

    /// <summary>A port number the container listens on.</summary>
    protected string Port(string id, Node node) => Variable(new TerraformVariable($"{id}_port", "number", $"Port the {node.Name} container listens on.")
    {
        Condition = $"var.{id}_port >= 1 && var.{id}_port <= 65535",
        ConditionMessage = "Use a port from 1 to 65535.",
    });

    protected string Image(string id, Node node) => Variable(new TerraformVariable($"{id}_image", "string", $"Container image of {node.Name}, including its registry and tag."));

    /// <summary>A variable that takes one of a few values.</summary>
    protected string Choice(string name, string description, IReadOnlyList<string> allowed) => Variable(new TerraformVariable(name, "string", description)
    {
        Condition = $"contains({HclText.List(allowed)}, var.{name})",
        ConditionMessage = $"Use one of: {string.Join(", ", allowed)}.",
    });

    /// <summary>A resource name in the files that no other resource has.</summary>
    protected string Unique(string name) => Numbered(name, "_", _identifiers);

    /// <summary>
    /// The quoted cloud name of a resource: the prefix, a hyphen and the slug, shortened so that the
    /// longest prefix still fits <paramref name="maxLength"/>, and numbered when a shortened slug repeats.
    /// </summary>
    protected string Name(string type, string slug, int maxLength, string suffix = "") =>
        $"\"${{var.name_prefix}}-{HclText.Inside(Slug(type, slug, maxLength - PrefixMaxLength - 1 - suffix.Length))}{suffix}\"";

    /// <summary><paramref name="slug"/> within <paramref name="maxLength"/>, distinct among the names of one type. Not escaped.</summary>
    protected string Slug(string type, string slug, int maxLength, string separator = "-")
    {
        if (!_names.TryGetValue(type, out HashSet<string>? taken))
        {
            _names[type] = taken = new HashSet<string>(StringComparer.Ordinal);
        }

        string baseName = (slug.Length > maxLength ? slug[..maxLength] : slug).TrimEnd('-');
        string candidate = baseName;
        for (int n = 2; !taken.Add(candidate); n++)
        {
            string suffix = separator + n.ToString(CultureInfo.InvariantCulture);
            candidate = (baseName.Length + suffix.Length > maxLength ? baseName[..(maxLength - suffix.Length)].TrimEnd('-') : baseName) + suffix;
        }

        return candidate;
    }

    /// <summary>True the first time <paramref name="key"/> is asked for: what several components share is written once.</summary>
    protected bool Once(string key) => _done.Add(key);

    protected void Note(string text)
    {
        if (!_notes.Contains(text, StringComparer.Ordinal))
        {
            _notes.Add(text);
        }
    }

    protected void LeaveOut(string text) => _leftOut.Add(text);

    protected void Output(string name, string description, string expression) => Outputs
        .Block($"output \"{name}\"", b => b.Set("description", HclText.String(description)).Set("value", expression)).Blank();

    /// <summary>The components that consume a channel, once each, in document order.</summary>
    protected IEnumerable<Node> Consumers(BrokerNode broker, Channel channel) => Document.Edges.OfType<ConsumeEdge>()
        .Where(e => e.Source.NodeId == broker.Id && e.Source.ChannelId == channel.Id)
        .Select(e => Document.Nodes.FirstOrDefault(n => n.Id == e.Target.NodeId)).OfType<Node>().Distinct();

    protected const string DeletionNote = "Nothing in the files protects data against deletion. Add `lifecycle { prevent_destroy = true }` to each resource whose data you cannot lose.";

    protected static string BackupNote(string argument) => $"Backups are not set in the files. Decide how long to keep them, with {argument}, before a database holds real data.";

    protected static string Number(int value) => value.ToString(CultureInfo.InvariantCulture);

    private static string Numbered(string baseName, string separator, HashSet<string> taken)
    {
        string candidate = baseName;
        for (int n = 2; !taken.Add(candidate); n++)
        {
            candidate = baseName + separator + n.ToString(CultureInfo.InvariantCulture);
        }

        return candidate;
    }

    private static PlanFile File(string name, HclBody body) => new() { Path = $"{ReferenceArtifacts.TerraformDirectory}/{name}", Content = body.ToString() };

    private HclBody WriteVariables()
    {
        var body = new HclBody();
        foreach (TerraformVariable variable in _variables)
        {
            body.Block($"variable \"{variable.Name}\"", b =>
            {
                b.Set("description", HclText.String(variable.Description)).Set("type", variable.Type);
                if (variable.Default is { } value)
                {
                    b.Set("default", value);
                }

                b.Set("nullable", "false");
                if (variable.Secret)
                {
                    b.Set("sensitive", "true").Set("ephemeral", "true");
                }

                if (variable.Condition is { } condition)
                {
                    b.Blank().Block("validation", v => v.Set("condition", condition).Set("error_message", HclText.String(variable.ConditionMessage!)));
                }
            }).Blank();
        }

        return body;
    }

    // Every value is null, which the variables refuse, so a value that was not filled in is reported.
    private HclBody WriteValues()
    {
        var body = new HclBody()
            .Comment("Copy this file to terraform.tfvars and replace every null.");
        if (_variables.Any(v => v.Secret))
        {
            body.Comment("Passwords are not listed here. Set each as an environment variable, as reference/README.md shows.");
        }

        body.Blank();
        foreach (TerraformVariable variable in _variables.Where(v => !v.Secret))
        {
            body.Comment(variable.Description).Set(variable.Name, variable.Default ?? "null").Blank();
        }

        return body;
    }
}
