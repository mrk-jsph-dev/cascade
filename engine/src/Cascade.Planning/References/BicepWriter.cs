using System.Text;
using Cascade.Packaging;
using static System.FormattableString;

namespace Cascade.Planning.References;

/// <summary>
/// Writes <c>main.bicep</c> and <c>main.bicepparam</c> for the hosted components. Names derive from
/// a required <c>namePrefix</c> and the component slugs. Images, ports, SKUs, versions, storage and
/// credentials are required parameters without defaults, because Cascade has no basis for choosing
/// them. Output depends only on the document, in its order.
/// </summary>
internal sealed class BicepWriter
{
    /// <summary>Container app names are at most 32 characters; the prefix takes up to 12 and a hyphen.</summary>
    private const int ContainerAppSlugLength = 19;

    /// <summary>Service Bus namespace names are at most 50 characters; the prefix takes up to 12 and a hyphen.</summary>
    private const int ServiceBusSlugLength = 37;

    private const int NamePrefixMaxLength = 12;
    private const int NamePrefixMinLength = 3;

    private readonly CascadeDocument _document;
    private readonly IReadOnlyList<HostedComponent> _hosted;
    private readonly HashSet<string> _identifiers = new(BicepText.Reserved, StringComparer.Ordinal);
    private readonly HashSet<string> _containerAppNames = new(StringComparer.Ordinal);
    private readonly HashSet<string> _serviceBusNames = new(StringComparer.Ordinal);
    private readonly List<TemplateParameter> _parameters = [];
    private readonly StringBuilder _resources = new();
    private readonly StringBuilder _outputs = new();

    public BicepWriter(CascadeDocument document, IReadOnlyList<HostedComponent> hosted)
    {
        _document = document;
        _hosted = hosted;
    }

    public BicepTemplate Write()
    {
        _parameters.Add(new TemplateParameter("namePrefix", "string", "Prefix of every resource name: lowercase letters, digits and hyphens, starting with a letter. Several resource names must be globally unique.")
        {
            MinLength = NamePrefixMinLength,
            MaxLength = NamePrefixMaxLength,
        });

        bool containers = _hosted.Any(h => h.Kind == HostingKind.ContainerApp);
        if (containers)
        {
            WriteContainerAppsEnvironment();
        }

        foreach (HostedComponent hosted in _hosted)
        {
            string id = Identifier(hosted.Node.Slug);
            switch (hosted.Kind)
            {
                case HostingKind.ContainerApp:
                    WriteContainerApp(hosted, id);
                    break;
                case HostingKind.PostgreSqlFlexibleServer:
                    WritePostgreSql(hosted, id);
                    break;
                case HostingKind.ServiceBusNamespace:
                    WriteServiceBus(hosted, id);
                    break;
                default:
                    throw new InvalidOperationException($"Unexpected hosting kind {hosted.Kind}.");
            }
        }

        var main = new StringBuilder()
            .Append("// Example template for the design \"").Append(BicepText.Comment(_document.Name)).Append("\".\n")
            .Append("// It is an example to adapt, not a tested deployment. See reference/README.md.\n")
            .Append("targetScope = 'resourceGroup'\n\n")
            .Append("@description('Azure region of every resource.')\n")
            .Append("param location string = resourceGroup().location\n\n");
        foreach (TemplateParameter parameter in _parameters)
        {
            WriteParameter(main, parameter);
        }

        main.Append(_resources);
        if (_outputs.Length > 0)
        {
            main.Append(_outputs);
        }

        var file = new StringBuilder("using 'main.bicep'\n\n");
        foreach (TemplateParameter parameter in _parameters)
        {
            string read = $"readEnvironmentVariable('{parameter.EnvironmentVariable}')";
            file.Append("param ").Append(parameter.Name).Append(" = ").Append(parameter.Type == "int" ? $"int({read})" : read).Append('\n');
        }

        return new BicepTemplate(main.ToString().TrimEnd('\n') + "\n", file.ToString(), _parameters);
    }

    private static void WriteParameter(StringBuilder main, TemplateParameter parameter)
    {
        if (parameter.Secure)
        {
            main.Append("@secure()\n");
        }

        main.Append("@description(").Append(BicepText.String(parameter.Description)).Append(")\n");
        if (parameter.Allowed is { } allowed)
        {
            main.Append("@allowed([").Append(string.Join(", ", allowed.Select(BicepText.String))).Append("])\n");
        }

        AppendLimit(main, "minLength", parameter.MinLength);
        AppendLimit(main, "maxLength", parameter.MaxLength);
        AppendLimit(main, "minValue", parameter.MinValue);
        AppendLimit(main, "maxValue", parameter.MaxValue);
        main.Append("param ").Append(parameter.Name).Append(' ').Append(parameter.Type).Append("\n\n");
    }

    private static void AppendLimit(StringBuilder main, string decorator, int? value)
    {
        if (value is { } v)
        {
            main.Append('@').Append(decorator).Append('(').Append(v.ToString(System.Globalization.CultureInfo.InvariantCulture)).Append(")\n");
        }
    }

    private void WriteContainerAppsEnvironment()
    {
        _resources.Append(Invariant($"""
            resource logAnalytics 'Microsoft.OperationalInsights/workspaces@{QualifiedHosting.LogAnalyticsApiVersion}' = {"{"}
              name: '${"{"}namePrefix{"}"}-logs'
              location: location
              properties: {"{"}
                sku: {"{"}
                  name: 'PerGB2018'
                {"}"}
              {"}"}
            {"}"}

            resource containerAppsEnvironment 'Microsoft.App/managedEnvironments@{QualifiedHosting.ContainerAppsApiVersion}' = {"{"}
              name: '${"{"}namePrefix{"}"}-env'
              location: location
              properties: {"{"}
                appLogsConfiguration: {"{"}
                  destination: 'log-analytics'
                  logAnalyticsConfiguration: {"{"}
                    customerId: logAnalytics.properties.customerId
                    sharedKey: logAnalytics.listKeys().primarySharedKey
                  {"}"}
                {"}"}
              {"}"}
            {"}"}


            """));
    }

    private void WriteContainerApp(HostedComponent hosted, string id)
    {
        Node node = hosted.Node;
        string image = Parameter(new TemplateParameter($"{id}Image", "string", $"Container image of {node.Name}, including its registry and tag."));
        string slug = ResourceSlug(Slug(node), ContainerAppSlugLength, _containerAppNames);
        var text = new StringBuilder()
            .Append("// ").Append(BicepText.Comment(node.Name)).Append('\n')
            .Append("resource ").Append(id).Append(" 'Microsoft.App/containerApps@").Append(QualifiedHosting.ContainerAppsApiVersion).Append("' = {\n")
            .Append("  name: '${namePrefix}-").Append(slug).Append("'\n")
            .Append("  location: location\n")
            .Append("  identity: {\n    type: 'SystemAssigned'\n  }\n")
            .Append("  properties: {\n")
            .Append("    environmentId: containerAppsEnvironment.id\n");
        IngressExposure ingress = hosted.Resource.Ingress ?? IngressExposure.None;
        if (ingress != IngressExposure.None)
        {
            string port = Parameter(new TemplateParameter($"{id}TargetPort", "int", $"Port the {node.Name} container listens on.") { MinValue = 1, MaxValue = 65535 });
            text.Append("    configuration: {\n      ingress: {\n")
                .Append("        external: ").Append(ingress == IngressExposure.External ? "true" : "false").Append('\n')
                .Append("        targetPort: ").Append(port).Append('\n')
                .Append("      }\n    }\n");
            if (ingress == IngressExposure.External)
            {
                _outputs.Append("output ").Append(Unique($"{id}Fqdn")).Append(" string = ").Append(id).Append(".properties.configuration.ingress.fqdn\n");
            }
        }

        text.Append("    template: {\n      containers: [\n        {\n")
            .Append("          name: '").Append(slug).Append("'\n")
            .Append("          image: ").Append(image).Append('\n')
            .Append("        }\n      ]\n");
        if (hosted.Resource.Scaling is { } scaling)
        {
            text.Append(Invariant($"      scale: {"{"}\n        minReplicas: {scaling.MinReplicas}\n        maxReplicas: {scaling.MaxReplicas}\n      {"}"}\n"));
        }

        text.Append("    }\n  }\n}\n\n");
        _resources.Append(text);
    }

    private void WritePostgreSql(HostedComponent hosted, string id)
    {
        Node node = hosted.Node;
        string login = Parameter(new TemplateParameter($"{id}AdministratorLogin", "string", $"Administrator login of {node.Name}."));
        string password = Parameter(new TemplateParameter($"{id}AdministratorPassword", "string", $"Administrator password of {node.Name}.", Secure: true));
        string sku = Parameter(new TemplateParameter($"{id}SkuName", "string", $"Compute SKU name of {node.Name}, from the Azure Database for PostgreSQL documentation."));
        string tier = Parameter(new TemplateParameter($"{id}SkuTier", "string", $"Compute tier of {node.Name}.") { Allowed = ["Burstable", "GeneralPurpose", "MemoryOptimized"] });
        string version = Parameter(new TemplateParameter($"{id}Version", "string", $"PostgreSQL major version of {node.Name}."));
        string storage = Parameter(new TemplateParameter($"{id}StorageSizeGB", "int", $"Storage size of {node.Name}, in GiB.") { MinValue = 32 });
        _resources
            .Append("// ").Append(BicepText.Comment(node.Name)).Append('\n')
            .Append("resource ").Append(id).Append(" 'Microsoft.DBforPostgreSQL/flexibleServers@").Append(QualifiedHosting.PostgreSqlApiVersion).Append("' = {\n")
            .Append("  name: '${namePrefix}-").Append(Slug(node)).Append("'\n")
            .Append("  location: location\n")
            .Append("  sku: {\n    name: ").Append(sku).Append("\n    tier: ").Append(tier).Append("\n  }\n")
            .Append("  properties: {\n")
            .Append("    version: ").Append(version).Append('\n')
            .Append("    administratorLogin: ").Append(login).Append('\n')
            .Append("    administratorLoginPassword: ").Append(password).Append('\n')
            .Append("    storage: {\n      storageSizeGB: ").Append(storage).Append("\n    }\n")
            .Append("  }\n}\n\n")
            .Append("resource ").Append(Identifier(node.Slug + "-database")).Append(" 'Microsoft.DBforPostgreSQL/flexibleServers/databases@").Append(QualifiedHosting.PostgreSqlApiVersion).Append("' = {\n")
            .Append("  parent: ").Append(id).Append('\n')
            .Append("  name: '").Append(Slug(node)).Append("'\n")
            .Append("}\n\n");
    }

    private void WriteServiceBus(HostedComponent hosted, string id)
    {
        var broker = (BrokerNode)hosted.Node;
        bool topics = broker.Spec.Channels.Any(c => c.Type == ChannelType.Topic);
        string sku = Parameter(new TemplateParameter($"{id}Sku", "string", topics ? $"Service Bus tier of {broker.Name}; topics need Standard or Premium." : $"Service Bus tier of {broker.Name}.")
        {
            Allowed = topics ? ["Standard", "Premium"] : ["Basic", "Standard", "Premium"],
        });

        // Azure documents no default number of messaging units for Premium, so the template asks for one.
        string capacity = Parameter(new TemplateParameter(
            $"{id}PremiumCapacity", "int", $"Messaging units of {broker.Name} when its tier is Premium, from the Service Bus Premium documentation; Basic and Standard ignore it.")
        {
            MinValue = 1,
        });

        // Namespace names are 6 to 50 characters: a short slug gets a suffix so the shortest prefix
        // still fits, and a long one is shortened so the longest prefix does. The padded name is the
        // one claimed, so a one-letter broker "x" and a broker whose slug is "x-bus" stay distinct.
        string slug = Slug(broker);
        string padded = NamePrefixMinLength + 1 + slug.Length < 6 ? slug + "-bus" : slug;
        string name = ResourceSlug(padded, ServiceBusSlugLength, _serviceBusNames);
        _resources
            .Append("// ").Append(BicepText.Comment(broker.Name)).Append('\n')
            .Append("resource ").Append(id).Append(" 'Microsoft.ServiceBus/namespaces@").Append(QualifiedHosting.ServiceBusApiVersion).Append("' = {\n")
            .Append("  name: '${namePrefix}-").Append(name).Append("'\n")
            .Append("  location: location\n")
            .Append("  sku: {\n    name: ").Append(sku).Append("\n    capacity: ").Append(sku).Append(" == 'Premium' ? ").Append(capacity).Append(" : null\n  }\n")
            .Append("  properties: {\n    disableLocalAuth: true\n    minimumTlsVersion: '1.2'\n  }\n")
            .Append("}\n\n");

        // Service Bus moves a message to the dead-letter queue once it exceeds maxDeliveryCount, so the
        // channel's delivery limit carries over; there is no setting that drops it instead.
        foreach (Channel channel in broker.Spec.Channels)
        {
            string channelId = Identifier($"{broker.Slug}-{channel.Name.Replace('.', '-')}");
            string maxDeliveries = channel.MaxDeliveries.ToString(System.Globalization.CultureInfo.InvariantCulture);
            if (channel.Type == ChannelType.Queue)
            {
                _resources
                    .Append("resource ").Append(channelId).Append(" 'Microsoft.ServiceBus/namespaces/queues@").Append(QualifiedHosting.ServiceBusApiVersion).Append("' = {\n")
                    .Append("  parent: ").Append(id).Append('\n')
                    .Append("  name: ").Append(BicepText.String(channel.Name)).Append('\n')
                    .Append("  properties: {\n    maxDeliveryCount: ").Append(maxDeliveries).Append("\n  }\n")
                    .Append("}\n\n");
                continue;
            }

            _resources
                .Append("resource ").Append(channelId).Append(" 'Microsoft.ServiceBus/namespaces/topics@").Append(QualifiedHosting.ServiceBusApiVersion).Append("' = {\n")
                .Append("  parent: ").Append(id).Append('\n')
                .Append("  name: ").Append(BicepText.String(channel.Name)).Append('\n')
                .Append("}\n\n");
            var subscribers = new HashSet<string>(StringComparer.Ordinal);
            foreach (Edge edge in _document.Edges)
            {
                if (edge is ConsumeEdge consume && consume.Source.NodeId == broker.Id && consume.Source.ChannelId == channel.Id
                    && _document.Nodes.FirstOrDefault(n => n.Id == consume.Target.NodeId) is { } consumer && subscribers.Add(consumer.Slug))
                {
                    _resources
                        .Append("resource ").Append(Identifier($"{channelId}-{consumer.Slug}")).Append(" 'Microsoft.ServiceBus/namespaces/topics/subscriptions@").Append(QualifiedHosting.ServiceBusApiVersion).Append("' = {\n")
                        .Append("  parent: ").Append(channelId).Append('\n')
                        .Append("  name: '").Append(Slug(consumer)).Append("'\n")
                        .Append("  properties: {\n    maxDeliveryCount: ").Append(maxDeliveries).Append("\n  }\n")
                        .Append("}\n\n");
                }
            }
        }
    }

    /// <summary>
    /// Adds a parameter under a name no other symbol uses. Parameter names derive from component
    /// identifiers ("orders" + "Image"), so a component named like one of them ("orders-image")
    /// would otherwise declare the same symbol twice.
    /// </summary>
    private string Parameter(TemplateParameter parameter)
    {
        string name = Unique(parameter.Name);
        _parameters.Add(name == parameter.Name ? parameter : parameter with { Name = name });
        return name;
    }

    // The schema's slugs come back unchanged. The CLI also takes documents that were not checked against it.
    private static string Slug(Node node) => Names.SlugFromText(node.Slug, "component");

    /// <summary>A camel-case identifier from a slug-like name, unique in the template.</summary>
    private string Identifier(string slug) => Unique(BicepText.Identifier(Names.Camel(Names.FromSlug(slug))));

    /// <summary>
    /// <paramref name="baseName"/>, or the first free numbered variant of it. Parameters, resources and
    /// outputs share one set with the Bicep keywords and fixed symbols, claimed in document order.
    /// </summary>
    private string Unique(string baseName)
    {
        string candidate = baseName;
        for (int n = 2; !_identifiers.Add(candidate); n++)
        {
            candidate = baseName + n.ToString(System.Globalization.CultureInfo.InvariantCulture);
        }

        return candidate;
    }

    /// <summary>
    /// <paramref name="slug"/> shortened to <paramref name="maxLength"/>, and numbered when a shortened
    /// slug repeats one already in <paramref name="taken"/>, so resource names of one type stay distinct.
    /// </summary>
    private static string ResourceSlug(string slug, int maxLength, HashSet<string> taken)
    {
        string baseName = (slug.Length > maxLength ? slug[..maxLength] : slug).TrimEnd('-');
        string candidate = baseName;
        for (int n = 2; !taken.Add(candidate); n++)
        {
            string suffix = "-" + n.ToString(System.Globalization.CultureInfo.InvariantCulture);
            candidate = (baseName.Length + suffix.Length > maxLength ? baseName[..(maxLength - suffix.Length)].TrimEnd('-') : baseName) + suffix;
        }

        return candidate;
    }
}
