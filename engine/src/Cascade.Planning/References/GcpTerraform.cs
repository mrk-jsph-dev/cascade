namespace Cascade.Planning.References;

/// <summary>
/// Terraform for Google Cloud. The project and the VPC network are inputs. Every container gets its own
/// service account without permissions, and databases and caches are reachable only inside the network.
/// </summary>
internal sealed class GcpTerraform(CascadeDocument document, IReadOnlyList<TerraformComponent> components, IReadOnlyList<string> leftOut)
    : TerraformWriter(document, components, leftOut)
{
    /// <summary>Cloud Run service and worker pool names have fewer than 50 characters.</summary>
    private const int CloudRunNameLength = 49;

    private const int ServiceAccountNameLength = 30;
    private const int ServiceAccountNameMinLength = 6;
    private const int InstanceNameLength = 63;
    private const int BucketNameLength = 63;

    /// <summary>Topic and subscription names have at most 255 characters; channel names are far shorter.</summary>
    private const int TopicNameLength = 255;

    /// <summary>The delivery attempts Pub/Sub accepts before it moves a message to the dead-letter topic.</summary>
    private const int MinDeliveryAttempts = 5;
    private const int MaxDeliveryAttempts = 100;

    protected override (string Name, string Version) Provider => ("google", QualifiedTerraform.GoogleProviderVersion);

    protected override string StateStore => "a Cloud Storage bucket";

    protected override string StateExample => """
        terraform {
          backend "gcs" {
            bucket = "your-state-bucket"
            prefix = "production"
          }
        }
        """;

    protected override void WriteProvider(HclBody provider) => provider.Set("project", "var.project_id").Set("region", "var.region");

    protected override void WriteSharedVariables()
    {
        SharedVariable("project_id", "string", "Id of the existing Google Cloud project.");
        SharedVariable("region", "string", "Google Cloud region of every resource.");
        Note("Enable the API of every service the files use in the project first, for example with `gcloud services enable`.");
        Note("The provider protects services, worker pools and databases against deletion. Set `deletion_protection = false` on one before you remove it.");
    }

    protected override void WriteComponent(TerraformComponent component, string id)
    {
        switch (component.Kind)
        {
            case TerraformKind.CloudRunService:
                WriteService(component, id);
                break;
            case TerraformKind.CloudRunWorkerPool:
                WriteWorkerPool(component, id);
                break;
            case TerraformKind.CloudSqlPostgreSql:
            case TerraformKind.CloudSqlSqlServer:
                WriteDatabase(component, id);
                break;
            case TerraformKind.MemorystoreValkey:
                WriteCache(component.Node, id);
                break;
            case TerraformKind.CloudStorageBucket:
                WriteBucket(component.Node, id);
                break;
            case TerraformKind.PubSubTopics:
                WriteTopics((BrokerNode)component.Node);
                break;
            default:
                throw new InvalidOperationException($"Unexpected kind {component.Kind}.");
        }
    }

    private string Network() => SharedVariable("network", "string", "Existing VPC network, as projects/PROJECT/global/networks/NAME.");

    private void WriteServiceAccount(Node node, string id)
    {
        string slug = PrefixMinLength + 1 + node.Slug.Length < ServiceAccountNameMinLength ? node.Slug + "-run" : node.Slug;
        Main.Resource("google_service_account", id, b => b.Set("account_id", Name("service-account", slug, ServiceAccountNameLength)));
        Note("Each container runs as its own service account without permissions. Grant each only the roles it needs.");
    }

    private void WriteService(TerraformComponent component, string id)
    {
        Node node = component.Node;
        bool external = component.Resource.Ingress == IngressExposure.External;
        string image = Image(id, node);
        string port = Port(id, node);
        Main.Comment(node.Name);
        WriteServiceAccount(node, id);
        Main.Resource("google_cloud_run_v2_service", id, b =>
        {
            b.Set("name", Name("cloud-run", node.Slug, CloudRunNameLength))
                .Set("location", "var.region")
                .Set("ingress", external ? "\"INGRESS_TRAFFIC_ALL\"" : "\"INGRESS_TRAFFIC_INTERNAL_ONLY\"")
                .Blank()
                .Block("template", t => t
                    .Set("service_account", $"google_service_account.{id}.email")
                    .Blank()
                    .Block("containers", c => c.Set("image", image).Blank().Block("ports", p => p.Set("container_port", port))));
            if (component.Resource.Scaling is { } scaling)
            {
                b.Blank().Block("scaling", s => s
                    .Set("min_instance_count", Number(scaling.MinReplicas))
                    .Set("max_instance_count", Number(scaling.MaxReplicas)));
            }
        });
        Output($"{id}_uri", $"Address of {node.Name}.", $"google_cloud_run_v2_service.{id}.uri");
        Note("Cloud Run accepts only callers with the Cloud Run Invoker role (`roles/run.invoker`). Grant it to the services that call one, or to `allUsers` for a public one.");
    }

    private void WriteWorkerPool(TerraformComponent component, string id)
    {
        Node node = component.Node;
        string image = Image(id, node);
        string count = component.Resource.Scaling is { } scaling
            ? Number(scaling.MinReplicas)
            : Variable(new TerraformVariable($"{id}_count", "number", $"Number of {node.Name} instances to run."));
        Main.Comment(node.Name);
        WriteServiceAccount(node, id);
        Main.Resource("google_cloud_run_v2_worker_pool", id, b => b
            .Set("name", Name("worker-pool", node.Slug, CloudRunNameLength))
            .Set("location", "var.region")
            .Blank()
            .Block("template", t => t
                .Set("service_account", $"google_service_account.{id}.email")
                .Blank()
                .Block("containers", c => c.Set("image", image)))
            .Blank()
            .Block("scaling", s => s.Set("manual_instance_count", count)));
        if (component.Resource.Scaling is { } bounds && bounds.MaxReplicas > bounds.MinReplicas)
        {
            LeaveOut($"Up to {Number(bounds.MaxReplicas)} copies of {node.Name}: the files give a worker pool a fixed number of instances, {Number(bounds.MinReplicas)}.");
        }
    }

    private void WriteDatabase(TerraformComponent component, string id)
    {
        Node node = component.Node;
        bool sqlServer = component.Kind == TerraformKind.CloudSqlSqlServer;
        string network = Network();
        string version = Variable(new TerraformVariable($"{id}_database_version", "string", $"{(sqlServer ? "SQL Server" : "PostgreSQL")} version of {node.Name}, as the Cloud SQL documentation writes it."));
        string edition = Choice($"{id}_edition", $"Cloud SQL edition of {node.Name}.", ["ENTERPRISE", "ENTERPRISE_PLUS"]);
        string tier = Variable(new TerraformVariable($"{id}_tier", "string", $"Machine type of {node.Name}, from the Cloud SQL documentation."));
        string? username = sqlServer ? null : Variable(new TerraformVariable($"{id}_username", "string", $"Login of the PostgreSQL user the files create for {node.Name}."));
        (string password, string passwordVersion) = Secret($"{id}_password", sqlServer ? $"Password of the sqlserver administrator of {node.Name}." : $"Password of that user of {node.Name}.");
        Main.Comment(node.Name)
            .Resource("google_sql_database_instance", id, b =>
            {
                b.Set("name", Name("database", node.Slug, InstanceNameLength))
                    .Set("region", "var.region")
                    .Set("database_version", version);
                if (sqlServer)
                {
                    b.Set("root_password_wo", password).Set("root_password_wo_version", $"tostring({passwordVersion})");
                }

                b.Blank().Block("settings", s => s
                    .Set("edition", edition)
                    .Set("tier", tier)
                    .Blank()
                    .Block("ip_configuration", i => i
                        .Set("ipv4_enabled", "false")
                        .Set("private_network", network)
                        .Set("ssl_mode", "\"ENCRYPTED_ONLY\"")));
            })
            .Resource("google_sql_database", id, b => b
                .Set("name", HclText.String(node.Slug))
                .Set("instance", $"google_sql_database_instance.{id}.name"));
        if (username is not null)
        {
            Main.Resource("google_sql_user", id, b => b
                .Set("name", username)
                .Set("instance", $"google_sql_database_instance.{id}.name")
                .Set("password_wo", password)
                .Set("password_wo_version", passwordVersion));
        }

        Note("Databases have private addresses only. The VPC network needs private services access before the first one is created.");
        Note(BackupNote("`backup_configuration`"));
    }

    private void WriteCache(Node node, string id)
    {
        string network = Network();
        string subnetwork = SharedVariable("subnetwork", "string", "Existing subnetwork for the cache endpoints, as projects/PROJECT/regions/REGION/subnetworks/NAME.");
        string version = Variable(new TerraformVariable($"{id}_engine_version", "string", $"Valkey version of {node.Name}, as the Memorystore documentation writes it."));
        string type = Variable(new TerraformVariable($"{id}_node_type", "string", $"Node type of {node.Name}, from the Memorystore for Valkey documentation."));
        string shards = Variable(new TerraformVariable($"{id}_shards", "number", $"Number of shards of {node.Name}.") { Condition = $"var.{id}_shards >= 1", ConditionMessage = "Use 1 shard or more." });
        if (Once("memorystore-policy"))
        {
            Main.Comment("Lets Memorystore create its endpoints in the network. A network has one such policy per region.")
                .Resource("google_network_connectivity_service_connection_policy", "memorystore", b => b
                    .Set("name", "\"${var.name_prefix}-memorystore\"")
                    .Set("location", "var.region")
                    .Set("service_class", "\"gcp-memorystore\"")
                    .Set("network", network)
                    .Blank()
                    .Block("psc_config", p => p.Set("subnetworks", $"[{subnetwork}]")));
            Note("If the network already has a service connection policy for Memorystore in this region, remove `google_network_connectivity_service_connection_policy.memorystore` from the files and from `depends_on`.");
        }

        Main.Comment(node.Name).Resource("google_memorystore_instance", id, b => b
            .Set("instance_id", Name("cache", node.Slug, InstanceNameLength))
            .Set("location", "var.region")
            .Set("engine_version", version)
            .Set("node_type", type)
            .Set("shard_count", shards)
            .Set("authorization_mode", "\"IAM_AUTH\"")
            .Set("transit_encryption_mode", "\"SERVER_AUTHENTICATION\"")
            .Blank()
            .Block("desired_auto_created_endpoints", e => e.Set("project_id", "var.project_id").Set("network", network))
            .Blank()
            .Set("depends_on", "[google_network_connectivity_service_connection_policy.memorystore]"));
        Note("The cache accepts IAM sign-in only. Its clients need a role that allows connecting, and a client library that sends an access token.");
    }

    private void WriteBucket(Node node, string id) => Main
        .Comment(node.Name)
        .Resource("google_storage_bucket", id, b => b
            .Set("name", Name("bucket", node.Slug, BucketNameLength))
            .Set("location", "var.region")
            .Set("uniform_bucket_level_access", "true")
            .Set("public_access_prevention", "\"enforced\""));

    private void WriteTopics(BrokerNode broker)
    {
        Main.Comment(broker.Name);
        foreach (Channel channel in broker.Spec.Channels)
        {
            string id = Unique(HclText.Identifier($"{broker.Slug}-{channel.Name}"));
            string name = Name("topic", channel.Name, TopicNameLength);
            Main.Resource("google_pubsub_topic", id, b => b.Set("name", name));
            string? dead = DeadLetterTopic(broker, channel, id);

            // A queue gives each message to one consumer, so all its consumers share one subscription.
            if (channel.Type == ChannelType.Queue)
            {
                WriteSubscription(channel, id, id, Name("subscription", channel.Name, TopicNameLength), dead);
                continue;
            }

            foreach (Node consumer in Consumers(broker, channel))
            {
                WriteSubscription(channel, id, Unique($"{id}_{HclText.Identifier(consumer.Slug)}"), Name("subscription", $"{channel.Name}-{consumer.Slug}", TopicNameLength), dead);
            }
        }
    }

    // The dead-letter topic, when the design has one, a subscription can use it and Pub/Sub accepts its delivery limit.
    private string? DeadLetterTopic(BrokerNode broker, Channel channel, string id)
    {
        string limit = $"Delivery limit of {channel.Name} ({Number(channel.MaxDeliveries)})";
        if (!channel.DeadLetter)
        {
            LeaveOut($"{limit}: Pub/Sub applies one only with a dead-letter topic, which the design does not have.");
            return null;
        }

        if (channel.Type == ChannelType.Topic && !Consumers(broker, channel).Any())
        {
            LeaveOut($"{limit}, and its dead-letter topic: both belong to a subscription, and nothing in the design consumes the topic.");
            return null;
        }

        if (channel.MaxDeliveries is < MinDeliveryAttempts or > MaxDeliveryAttempts)
        {
            LeaveOut($"{limit}, and its dead-letter topic: Pub/Sub accepts {MinDeliveryAttempts} to {MaxDeliveryAttempts} attempts.");
            return null;
        }

        if (Once("project"))
        {
            Main.Block("data \"google_project\" \"this\"", b => b.Set("project_id", "var.project_id")).Blank();
            Main.Block("locals", b => b
                .Comment("Pub/Sub moves messages to a dead-letter topic as this service account.")
                .Set("pubsub_agent", "\"serviceAccount:service-${data.google_project.this.number}@gcp-sa-pubsub.iam.gserviceaccount.com\"")).Blank();
        }

        string dead = Unique($"{id}_dead_letter");
        string deadName = channel.Name + "-dead-letter";
        Main.Resource("google_pubsub_topic", dead, b => b.Set("name", Name("topic", deadName, TopicNameLength)))
            .Comment("A topic without a subscription drops its messages.")
            .Resource("google_pubsub_subscription", dead, b => NeverExpires(b.Set("name", Name("subscription", deadName, TopicNameLength)).Set("topic", $"google_pubsub_topic.{dead}.id")))
            .Resource("google_pubsub_topic_iam_member", dead, b => b
                .Set("topic", $"google_pubsub_topic.{dead}.id")
                .Set("role", "\"roles/pubsub.publisher\"")
                .Set("member", "local.pubsub_agent"));
        return dead;
    }

    private static HclBody NeverExpires(HclBody subscription) => subscription.Blank()
        .Comment("Never expires. By default, Pub/Sub deletes a subscription that nobody used for 31 days.")
        .Block("expiration_policy", e => e.Set("ttl", "\"\""));

    private void WriteSubscription(Channel channel, string topic, string id, string name, string? dead)
    {
        Main.Resource("google_pubsub_subscription", id, b =>
        {
            NeverExpires(b.Set("name", name).Set("topic", $"google_pubsub_topic.{topic}.id"));
            if (dead is not null)
            {
                b.Blank().Block("dead_letter_policy", d => d
                    .Set("dead_letter_topic", $"google_pubsub_topic.{dead}.id")
                    .Set("max_delivery_attempts", Number(channel.MaxDeliveries)));
            }
        });
        if (dead is not null)
        {
            Main.Resource("google_pubsub_subscription_iam_member", id, b => b
                .Set("subscription", $"google_pubsub_subscription.{id}.id")
                .Set("role", "\"roles/pubsub.subscriber\"")
                .Set("member", "local.pubsub_agent"));
        }
    }
}
