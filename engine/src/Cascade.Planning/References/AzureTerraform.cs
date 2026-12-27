namespace Cascade.Planning.References;

/// <summary>
/// Terraform for Azure. The subscription and resource group are inputs. Container apps share one
/// environment and log workspace, as in the Bicep template.
/// </summary>
internal sealed class AzureTerraform(CascadeDocument document, IReadOnlyList<TerraformComponent> components, IReadOnlyList<string> leftOut)
    : TerraformWriter(document, components, leftOut)
{
    private const int ContainerAppNameLength = 32;
    private const int DatabaseServerNameLength = 63;
    private const int CacheNameLength = 60;
    private const int StorageAccountNameLength = 24;
    private const int ServiceBusNameLength = 50;
    private const int ServiceBusNameMinLength = 6;
    private const int StorageContainerNameMinLength = 3;

    private readonly List<string> _resourceProviders = [];

    protected override (string Name, string Version) Provider => ("azurerm", QualifiedTerraform.AzureProviderVersion);

    protected override string StateStore => "a Blob Storage container";

    protected override string StateExample => """
        terraform {
          backend "azurerm" {
            resource_group_name  = "your-state-resource-group"
            storage_account_name = "yourstateaccount"
            container_name       = "tfstate"
            key                  = "production.tfstate"
            use_azuread_auth     = true
          }
        }
        """;

    protected override void WriteProvider(HclBody provider) => provider.Set("subscription_id", "var.subscription_id").Blank().Block("features", _ => { });

    protected override void WriteSharedVariables()
    {
        SharedVariable("subscription_id", "string", "Id of the existing Azure subscription.");
        SharedVariable("resource_group_name", "string", "Name of the existing resource group.");
        SharedVariable("location", "string", "Azure region of every resource.");
    }

    protected override void WriteComponent(TerraformComponent component, string id)
    {
        switch (component.Kind)
        {
            case TerraformKind.AzureContainerApp:
                WriteContainerApp(component, id);
                break;
            case TerraformKind.AzurePostgreSql:
                WritePostgreSql(component.Node, id);
                break;
            case TerraformKind.AzureSqlDatabase:
                WriteSqlDatabase(component.Node, id);
                break;
            case TerraformKind.AzureManagedRedis:
                WriteCache(component.Node, id);
                break;
            case TerraformKind.AzureBlobStorage:
                WriteStorage(component.Node, id);
                break;
            case TerraformKind.AzureServiceBus:
                WriteServiceBus((BrokerNode)component.Node, id);
                break;
            default:
                throw new InvalidOperationException($"Unexpected kind {component.Kind}.");
        }
    }

    private static HclBody Placed(HclBody body, string name) => body
        .Set("name", name)
        .Set("location", "var.location")
        .Set("resource_group_name", "var.resource_group_name");

    // Version 5 of the provider registers nothing by itself, so the README lists what to register.
    private void NeedsProvider(string name)
    {
        if (!_resourceProviders.Contains(name, StringComparer.Ordinal))
        {
            _resourceProviders.Add(name);
        }
    }

    protected override void WriteLastNotes() => Note(
        $"The subscription needs these resource providers: {string.Join(", ", _resourceProviders.Select(p => $"`{p}`"))}. Register each once with `az provider register --namespace NAME`.");

    private void WriteContainerApp(TerraformComponent component, string id)
    {
        Node node = component.Node;
        if (Once("environment"))
        {
            Main.Resource("azurerm_log_analytics_workspace", "this", b => Placed(b, "\"${var.name_prefix}-logs\"").Set("sku", "\"PerGB2018\""))
                .Resource("azurerm_container_app_environment", "this", b => Placed(b, "\"${var.name_prefix}-env\"")
                    .Set("logs_destination", "\"log-analytics\"")
                    .Set("log_analytics_workspace_id", "azurerm_log_analytics_workspace.this.id"));
            NeedsProvider("Microsoft.App");
            NeedsProvider("Microsoft.OperationalInsights");
            Note("Each container app has a managed identity without permissions. Grant each only the roles it needs, including pulling its image from a private registry.");
        }

        string image = Image(id, node);
        string cpu = Variable(new TerraformVariable($"{id}_cpu", "number", $"CPU cores of one {node.Name} replica."));
        string memory = Variable(new TerraformVariable($"{id}_memory", "string", $"Memory of one {node.Name} replica, such as 1Gi. Container Apps accepts only some pairs of CPU and memory."));
        IngressExposure ingress = component.Resource.Ingress ?? IngressExposure.None;
        string? port = ingress == IngressExposure.None ? null : Port(id, node);
        string name = Name("container-app", node.Slug, ContainerAppNameLength);
        Main.Comment(node.Name).Resource("azurerm_container_app", id, b =>
        {
            b.Set("name", name)
                .Set("resource_group_name", "var.resource_group_name")
                .Set("container_app_environment_id", "azurerm_container_app_environment.this.id")
                .Set("revision_mode", "\"Single\"")
                .Blank()
                .Block("identity", i => i.Set("type", "\"SystemAssigned\""));
            if (port is not null)
            {
                b.Blank().Block("ingress", i => i
                    .Set("external_enabled", ingress == IngressExposure.External ? "true" : "false")
                    .Set("target_port", port)
                    .Blank()
                    .Block("traffic_weight", t => t.Set("latest_revision", "true").Set("percentage", "100")));
            }

            b.Blank().Block("template", t =>
            {
                if (component.Resource.Scaling is { } scaling)
                {
                    t.Set("min_replicas", Number(scaling.MinReplicas)).Set("max_replicas", Number(scaling.MaxReplicas)).Blank();
                }

                t.Block("container", c => c
                    .Set("name", HclText.String(Slug("container", node.Slug, ContainerAppNameLength)))
                    .Set("image", image)
                    .Set("cpu", cpu)
                    .Set("memory", memory));
            });
        });
        if (ingress == IngressExposure.External)
        {
            Output($"{id}_fqdn", $"Address of {node.Name}.", $"azurerm_container_app.{id}.ingress[0].fqdn");
        }
    }

    private (string Login, string Password, string Version) Administrator(Node node, string id)
    {
        string login = Variable(new TerraformVariable($"{id}_administrator_login", "string", $"Administrator login of {node.Name}."));
        (string password, string version) = Secret($"{id}_administrator_password", $"Administrator password of {node.Name}.");
        Note("No firewall rule or private endpoint lets anything reach the databases yet. Add the ones your network needs.");
        Note(DeletionNote);
        return (login, password, version);
    }

    private void WritePostgreSql(Node node, string id)
    {
        string version = Variable(new TerraformVariable($"{id}_version", "string", $"PostgreSQL major version of {node.Name}."));
        string sku = Variable(new TerraformVariable($"{id}_sku_name", "string", $"Compute size of {node.Name}: a tier letter (B, GP or MO), an underscore and the SKU, such as GP_ followed by a name from the Azure Database for PostgreSQL documentation."));
        string storage = Variable(new TerraformVariable($"{id}_storage_mb", "number", $"Storage of {node.Name}, in MiB. The service accepts only some sizes, from 32768.") { Condition = $"var.{id}_storage_mb >= 32768", ConditionMessage = "Use 32768 or more." });
        (string login, string password, string passwordVersion) = Administrator(node, id);
        Main.Comment(node.Name)
            .Resource("azurerm_postgresql_flexible_server", id, b => Placed(b, Name("postgresql", node.Slug, DatabaseServerNameLength))
                .Set("version", version)
                .Set("sku_name", sku)
                .Set("storage_mb", storage)
                .Set("administrator_login", login)
                .Set("administrator_password_wo", password)
                .Set("administrator_password_wo_version", passwordVersion)
                .Blank()
                .Block("lifecycle", l => l
                    .Comment("Azure picks the zone, and a later run must not try to change it.")
                    .Set("ignore_changes", "[zone]")))
            .Resource("azurerm_postgresql_flexible_server_database", id, b => b
                .Set("name", HclText.String(node.Slug))
                .Set("server_id", $"azurerm_postgresql_flexible_server.{id}.id"));
        NeedsProvider("Microsoft.DBforPostgreSQL");
    }

    private void WriteSqlDatabase(Node node, string id)
    {
        string sku = Variable(new TerraformVariable($"{id}_sku_name", "string", $"Service objective of {node.Name}, from the Azure SQL Database documentation."));
        (string login, string password, string passwordVersion) = Administrator(node, id);
        Main.Comment(node.Name)
            .Resource("azurerm_mssql_server", id, b => Placed(b, Name("sql-server", node.Slug, DatabaseServerNameLength))
                .Comment("The version of the logical server, not of the database engine.")
                .Set("version", "\"12.0\"")
                .Set("minimum_tls_version", "\"1.2\"")
                .Set("administrator_login", login)
                .Set("administrator_login_password_wo", password)
                .Set("administrator_login_password_wo_version", passwordVersion))
            .Resource("azurerm_mssql_database", id, b => b
                .Set("name", HclText.String(node.Slug))
                .Set("server_id", $"azurerm_mssql_server.{id}.id")
                .Set("sku_name", sku));
        NeedsProvider("Microsoft.Sql");
    }

    private void WriteCache(Node node, string id)
    {
        string sku = Variable(new TerraformVariable($"{id}_sku_name", "string", $"Size of {node.Name}, from the Azure Managed Redis documentation."));
        Main.Comment(node.Name).Resource("azurerm_managed_redis", id, b => Placed(b, Name("cache", node.Slug, CacheNameLength))
            .Set("sku_name", sku)
            .Blank()
            .Block("default_database", d => d.Set("access_keys_authentication_enabled", "false")));
        NeedsProvider("Microsoft.Cache");
        Note("The cache accepts Microsoft Entra ID sign-in only. Give the identity of each client access with `azurerm_managed_redis_access_policy_assignment`.");
    }

    private void WriteStorage(Node node, string id)
    {
        // Account names have lowercase letters and digits only, so both parts lose their hyphens.
        string name = Slug("storage-account", node.Slug.Replace("-", string.Empty, StringComparison.Ordinal), StorageAccountNameLength - PrefixMaxLength, separator: string.Empty);
        string replication = Choice($"{id}_replication", $"How many copies of {node.Name} Azure keeps, and where.", ["LRS", "ZRS", "GRS", "RAGRS", "GZRS", "RAGZRS"]);
        Main.Comment(node.Name)
            .Resource("azurerm_storage_account", id, b => Placed(b, $"\"${{replace(var.name_prefix, \"-\", \"\")}}{HclText.Inside(name)}\"")
                .Set("account_tier", "\"Standard\"")
                .Set("account_replication_type", replication)
                .Set("allow_nested_items_to_be_public", "false"))
            .Resource("azurerm_storage_container", id, b => b
                .Set("name", HclText.String(node.Slug.Length < StorageContainerNameMinLength ? node.Slug + "-files" : node.Slug))
                .Set("storage_account_id", $"azurerm_storage_account.{id}.id"));
        NeedsProvider("Microsoft.Storage");
        Note(DeletionNote);
    }

    private void WriteServiceBus(BrokerNode broker, string id)
    {
        bool topics = broker.Spec.Channels.Any(c => c.Type == ChannelType.Topic);
        string sku = Choice($"{id}_sku", topics ? $"Service Bus tier of {broker.Name}; topics need Standard or Premium." : $"Service Bus tier of {broker.Name}.", topics ? ["Standard", "Premium"] : ["Basic", "Standard", "Premium"]);
        string units = Variable(new TerraformVariable($"{id}_premium_capacity", "number", $"Messaging units of {broker.Name} when its tier is Premium: 1, 2, 4, 8 or 16. Basic and Standard ignore it.")
        {
            Condition = $"contains([1, 2, 4, 8, 16], var.{id}_premium_capacity)",
            ConditionMessage = "Use 1, 2, 4, 8 or 16.",
        });
        string slug = PrefixMinLength + 1 + broker.Slug.Length < ServiceBusNameMinLength ? broker.Slug + "-bus" : broker.Slug;
        Main.Comment(broker.Name).Resource("azurerm_servicebus_namespace", id, b => Placed(b, Name("service-bus", slug, ServiceBusNameLength))
            .Set("sku", sku)
            .Set("capacity", $"{sku} == \"Premium\" ? {units} : 0")
            .Set("premium_messaging_partitions", $"{sku} == \"Premium\" ? 1 : 0")
            .Set("local_auth_enabled", "false")
            .Set("minimum_tls_version", "\"1.2\""));
        NeedsProvider("Microsoft.ServiceBus");
        Note("The Service Bus namespace accepts Microsoft Entra ID sign-in only. Give the identity of each sender and receiver a Service Bus role.");
        foreach (Channel channel in broker.Spec.Channels)
        {
            string channelId = Unique(HclText.Identifier($"{broker.Slug}-{channel.Name}"));
            if (channel.Type == ChannelType.Queue)
            {
                Main.Resource("azurerm_servicebus_queue", channelId, b => b
                    .Set("name", HclText.String(channel.Name))
                    .Set("namespace_id", $"azurerm_servicebus_namespace.{id}.id")
                    .Set("max_delivery_count", Number(channel.MaxDeliveries)));
                continue;
            }

            Main.Resource("azurerm_servicebus_topic", channelId, b => b
                .Set("name", HclText.String(channel.Name))
                .Set("namespace_id", $"azurerm_servicebus_namespace.{id}.id"));
            foreach (Node consumer in Consumers(broker, channel))
            {
                Main.Resource("azurerm_servicebus_subscription", Unique($"{channelId}_{HclText.Identifier(consumer.Slug)}"), b => b
                    .Set("name", HclText.String(Slug("subscription:" + channelId, consumer.Slug, ServiceBusNameLength)))
                    .Set("topic_id", $"azurerm_servicebus_topic.{channelId}.id")
                    .Set("max_delivery_count", Number(channel.MaxDeliveries)));
            }
        }
    }
}
