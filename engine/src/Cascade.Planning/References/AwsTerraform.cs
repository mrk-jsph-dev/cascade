namespace Cascade.Planning.References;

/// <summary>
/// Terraform for AWS. The VPC and its subnets are inputs. Containers get their own roles, log groups,
/// security groups and load balancers; databases and caches get a security group that accepts nothing,
/// because which component may reach them is the reader's decision.
/// </summary>
internal sealed class AwsTerraform(CascadeDocument document, IReadOnlyList<TerraformComponent> components, IReadOnlyList<string> leftOut)
    : TerraformWriter(document, components, leftOut)
{
    /// <summary>The limit for load balancer and target group names.</summary>
    private const int LoadBalancerNameLength = 32;

    private const int CacheNameLength = 40;
    private const int DatabaseNameLength = 63;
    private const int BucketNameLength = 63;
    private const int QueueNameLength = 80;

    /// <summary>The policy AWS recommends for HTTPS listeners: TLS 1.2 or 1.3, with post-quantum key exchange where the client supports it.</summary>
    private const string TlsPolicy = "ELBSecurityPolicy-TLS13-1-2-Res-PQ-2025-09";

    protected override (string Name, string Version) Provider => ("aws", QualifiedTerraform.AwsProviderVersion);

    protected override string StateStore => "an S3 bucket";

    protected override string StateExample => """
        terraform {
          backend "s3" {
            bucket       = "your-state-bucket"
            key          = "production/terraform.tfstate"
            region       = "your-region"
            encrypt      = true
            use_lockfile = true
          }
        }
        """;

    protected override void WriteProvider(HclBody provider) => provider.Set("region", "var.region");

    protected override void WriteSharedVariables() => SharedVariable("region", "string", "AWS Region of every resource.");

    protected override void WriteComponent(TerraformComponent component, string id)
    {
        switch (component.Kind)
        {
            case TerraformKind.EcsFargate:
                WriteFargate(component, id);
                break;
            case TerraformKind.EcsExpress:
                WriteExpress(component, id);
                break;
            case TerraformKind.RdsPostgreSql:
            case TerraformKind.RdsSqlServer:
                WriteDatabase(component, id);
                break;
            case TerraformKind.ElastiCacheValkey:
                WriteCache(component.Node, id);
                break;
            case TerraformKind.S3Bucket:
                WriteBucket(component.Node, id);
                break;
            case TerraformKind.SqsQueues:
                WriteQueues((BrokerNode)component.Node);
                break;
            default:
                throw new InvalidOperationException($"Unexpected kind {component.Kind}.");
        }
    }

    private string Vpc() => SharedVariable("vpc_id", "string", "Id of the existing VPC.");

    private string PrivateSubnets() => SharedVariable("private_subnet_ids", "list(string)", "Ids of existing private subnets, in at least two Availability Zones.");

    private string PublicSubnets() => SharedVariable("public_subnet_ids", "list(string)", "Ids of existing public subnets, in at least two Availability Zones.");

    private void WriteCluster()
    {
        if (!Once("cluster"))
        {
            return;
        }

        Main.Block("data \"aws_partition\" \"current\"", _ => { }).Blank()
            .Resource("aws_ecs_cluster", "this", b => b.Set("name", "var.name_prefix"));
        WriteRole("task_execution", "task-execution", "ecs-tasks.amazonaws.com", "AmazonECSTaskExecutionRolePolicy", "Lets ECS pull images and write logs.");
        Note("The containers can use no other AWS service yet. Give each a task role (`task_role_arn`) with only the permissions it needs.");
        Note("Private subnets need a route to the image registry and CloudWatch Logs, through a NAT gateway or VPC endpoints. Otherwise containers do not start.");
    }

    // No component writes a role, so these fixed names cannot meet a component's name.
    private void WriteRole(string id, string name, string service, string policy, string purpose) => Main
        .Comment(purpose)
        .Resource("aws_iam_role", id, b => b
            .Set("name", $"\"${{var.name_prefix}}-{name}\"")
            .SetObject("assume_role_policy", p => p
                .Set("Version", "\"2012-10-17\"")
                .SetObject("Statement", s => s
                    .Set("Effect", "\"Allow\"")
                    .Set("Action", "\"sts:AssumeRole\"")
                    .Set("Principal", $"{{ Service = \"{service}\" }}"), "[{", "}]"), "jsonencode({", "})"))
        .Resource("aws_iam_role_policy_attachment", id, b => b
            .Set("role", $"aws_iam_role.{id}.name")
            .Set("policy_arn", $"\"arn:${{data.aws_partition.current.partition}}:iam::aws:policy/service-role/{policy}\""));

    private void WriteLogGroup(Node node, string id) => Main
        .Resource("aws_cloudwatch_log_group", id, b => b.Set("name", $"\"/ecs/${{var.name_prefix}}/{HclText.Inside(node.Slug)}\""));

    private (string Cpu, string Memory) Size(Node node, string id) => (
        Variable(new TerraformVariable($"{id}_cpu", "number", $"CPU units of one {node.Name} task, where 1024 is one vCPU.")),
        Variable(new TerraformVariable($"{id}_memory", "number", $"Memory of one {node.Name} task, in MiB. Fargate accepts only some pairs of CPU and memory.")));

    private void WriteFargate(TerraformComponent component, string id)
    {
        Node node = component.Node;
        WriteCluster();
        IngressExposure ingress = component.Resource.Ingress ?? IngressExposure.None;
        string image = Image(id, node);
        (string cpu, string memory) = Size(node, id);
        string? port = ingress == IngressExposure.None ? null : Port(id, node);
        Main.Comment(node.Name);
        WriteLogGroup(node, id);
        Main.Resource("aws_ecs_task_definition", id, b => b
            .Set("family", $"\"${{var.name_prefix}}-{HclText.Inside(node.Slug)}\"")
            .Set("requires_compatibilities", "[\"FARGATE\"]")
            .Set("network_mode", "\"awsvpc\"")
            .Set("cpu", cpu)
            .Set("memory", memory)
            .Set("execution_role_arn", "aws_iam_role.task_execution.arn")
            .Blank()
            .SetObject("container_definitions", c =>
            {
                c.Set("name", HclText.String(node.Slug)).Set("image", image).Set("essential", "true");
                if (port is not null)
                {
                    c.Set("portMappings", $"[{{ containerPort = {port} }}]");
                }

                c.SetObject("logConfiguration", l => l
                    .Set("logDriver", "\"awslogs\"")
                    .SetObject("options", o => o
                        .Set("awslogs-group", $"aws_cloudwatch_log_group.{id}.name")
                        .Set("awslogs-region", "var.region")
                        .Set("awslogs-stream-prefix", HclText.String(node.Slug))));
            }, "jsonencode([{", "}])"));

        string tasks = Unique($"{id}_tasks");
        WriteSecurityGroup(tasks, node.Slug + "-tasks", $"Tasks of {node.Slug}");
        Main.Resource("aws_vpc_security_group_egress_rule", tasks, b => b
            .Set("security_group_id", $"aws_security_group.{tasks}.id")
            .Set("ip_protocol", "\"-1\"")
            .Set("cidr_ipv4", "\"0.0.0.0/0\""));
        if (port is not null)
        {
            WriteLoadBalancer(node, id, tasks, port, ingress);
        }

        string count = component.Resource.Scaling is { } scaling
            ? Number(scaling.MinReplicas)
            : Variable(new TerraformVariable($"{id}_count", "number", $"Number of {node.Name} tasks to run."));
        Main.Resource("aws_ecs_service", id, b =>
        {
            b.Set("name", $"\"${{var.name_prefix}}-{HclText.Inside(node.Slug)}\"")
                .Set("cluster", "aws_ecs_cluster.this.id")
                .Set("task_definition", $"aws_ecs_task_definition.{id}.arn")
                .Set("desired_count", count)
                .Set("launch_type", "\"FARGATE\"")
                .Blank()
                .Block("network_configuration", n => n
                    .Set("subnets", PrivateSubnets())
                    .Set("security_groups", $"[aws_security_group.{tasks}.id]"));
            if (port is not null)
            {
                b.Blank().Block("load_balancer", l => l
                    .Set("target_group_arn", $"aws_lb_target_group.{id}.arn")
                    .Set("container_name", HclText.String(node.Slug))
                    .Set("container_port", port));
            }

            b.Blank().Comment(port is null
                    ? "Tasks need the role's permissions to start."
                    : "Tasks need the role's permissions to start, and a target group accepts them only once a listener uses it.")
                .Set("depends_on", port is null
                    ? "[aws_iam_role_policy_attachment.task_execution]"
                    : $"[aws_iam_role_policy_attachment.task_execution, aws_lb_listener.{id}]");
        });
        if (component.Resource.Scaling is { } bounds && bounds.MaxReplicas > bounds.MinReplicas)
        {
            LeaveOut($"Up to {Number(bounds.MaxReplicas)} copies of {node.Name}: scaling on ECS needs a rule that says when to add tasks, which the design does not have. The files run {Number(bounds.MinReplicas)}.");
        }
    }

    private void WriteLoadBalancer(Node node, string id, string tasks, string port, IngressExposure ingress)
    {
        bool external = ingress == IngressExposure.External;
        string certificate = Variable(new TerraformVariable($"{id}_certificate_arn", "string", $"ARN of the existing ACM certificate for the HTTPS address of {node.Name}."));
        string health = HealthPath(node, id);
        string balancer = Unique($"{id}_load_balancer");
        WriteSecurityGroup(balancer, node.Slug + "-load-balancer", $"Load balancer of {node.Slug}");
        if (!external && Once("vpc"))
        {
            Main.Block("data \"aws_vpc\" \"this\"", b => b.Set("id", Vpc())).Blank();
        }

        Main.Comment(external ? "HTTPS from the internet." : "HTTPS from inside the VPC only.")
            .Resource("aws_vpc_security_group_ingress_rule", balancer, b => b
                .Set("security_group_id", $"aws_security_group.{balancer}.id")
                .Set("ip_protocol", "\"tcp\"")
                .Set("from_port", "443")
                .Set("to_port", "443")
                .Set("cidr_ipv4", external ? "\"0.0.0.0/0\"" : "data.aws_vpc.this.cidr_block"))
            .Resource("aws_vpc_security_group_egress_rule", balancer, b => b
                .Set("security_group_id", $"aws_security_group.{balancer}.id")
                .Set("ip_protocol", "\"tcp\"")
                .Set("from_port", port)
                .Set("to_port", port)
                .Set("referenced_security_group_id", $"aws_security_group.{tasks}.id"))
            .Resource("aws_vpc_security_group_ingress_rule", tasks, b => b
                .Set("security_group_id", $"aws_security_group.{tasks}.id")
                .Set("ip_protocol", "\"tcp\"")
                .Set("from_port", port)
                .Set("to_port", port)
                .Set("referenced_security_group_id", $"aws_security_group.{balancer}.id"))
            .Resource("aws_lb", id, b => b
                .Set("name", Name("lb", node.Slug, LoadBalancerNameLength))
                .Set("internal", external ? "false" : "true")
                .Set("load_balancer_type", "\"application\"")
                .Set("security_groups", $"[aws_security_group.{balancer}.id]")
                .Set("subnets", external ? PublicSubnets() : PrivateSubnets())
                .Set("drop_invalid_header_fields", "true"))
            .Resource("aws_lb_target_group", id, b => b
                .Set("name", Name("target-group", node.Slug, LoadBalancerNameLength))
                .Set("port", port)
                .Set("protocol", "\"HTTP\"")
                .Set("target_type", "\"ip\"")
                .Set("vpc_id", Vpc())
                .Blank()
                .Block("health_check", h => h.Set("path", health)))
            .Resource("aws_lb_listener", id, b => b
                .Set("load_balancer_arn", $"aws_lb.{id}.arn")
                .Set("port", "443")
                .Set("protocol", "\"HTTPS\"")
                .Set("ssl_policy", HclText.String(TlsPolicy))
                .Set("certificate_arn", certificate)
                .Blank()
                .Block("default_action", a => a
                    .Set("type", "\"forward\"")
                    .Set("target_group_arn", $"aws_lb_target_group.{id}.arn")));
        Output($"{id}_dns_name", $"Address of the load balancer of {node.Name}. Point the certificate's domain name at it.", $"aws_lb.{id}.dns_name");
    }

    private string HealthPath(Node node, string id) => Variable(new TerraformVariable($"{id}_health_path", "string", $"Path that answers with status 200 when {node.Name} is healthy.")
    {
        Condition = $"startswith(var.{id}_health_path, \"/\")",
        ConditionMessage = "Start the path with a slash.",
    });

    private void WriteExpress(TerraformComponent component, string id)
    {
        Node node = component.Node;
        WriteCluster();
        if (Once("express"))
        {
            WriteRole("express_infrastructure", "express-infrastructure", "ecs.amazonaws.com", "AmazonECSInfrastructureRoleforExpressGatewayServices", "Lets ECS Express Mode create and manage load balancers, security groups and scaling.");
            Note("ECS Express Mode makes a service public or internal from the subnets it gets: public subnets give a public address, private subnets an internal one. The first Express Mode service in a VPC decides which subnets its load balancer uses.");
        }

        bool external = component.Resource.Ingress == IngressExposure.External;
        string image = Image(id, node);
        (string cpu, string memory) = Size(node, id);
        string port = Port(id, node);
        string health = HealthPath(node, id);
        Main.Comment(node.Name);
        WriteLogGroup(node, id);
        Main.Resource("aws_ecs_express_gateway_service", id, b =>
        {
            b.Set("service_name", $"\"${{var.name_prefix}}-{HclText.Inside(node.Slug)}\"")
                .Set("cluster", "aws_ecs_cluster.this.name")
                .Set("execution_role_arn", "aws_iam_role.task_execution.arn")
                .Set("infrastructure_role_arn", "aws_iam_role.express_infrastructure.arn")
                .Set("cpu", $"tostring({cpu})")
                .Set("memory", $"tostring({memory})")
                .Set("health_check_path", health)
                .Blank()
                .Block("primary_container", c => c
                    .Set("image", image)
                    .Set("container_port", port)
                    .Blank()
                    .Block("aws_logs_configuration", l => l.Set("log_group", $"aws_cloudwatch_log_group.{id}.name")))
                .Blank()
                .Block("network_configuration", n => n.Set("subnets", external ? PublicSubnets() : PrivateSubnets()));
            if (component.Resource.Scaling is { } scaling)
            {
                b.Blank().Block("scaling_target", s => s
                    .Set("min_task_count", Number(scaling.MinReplicas))
                    .Set("max_task_count", Number(scaling.MaxReplicas)));
            }

            b.Blank()
                .Comment("The roles need their permissions while the service is created and deleted.")
                .Set("depends_on", "[aws_iam_role_policy_attachment.express_infrastructure, aws_iam_role_policy_attachment.task_execution]");
        });
    }

    private void WriteSecurityGroup(string id, string name, string description) => Main
        .Resource("aws_security_group", id, b => b
            .Set("name", $"\"${{var.name_prefix}}-{HclText.Inside(name)}\"")
            .Set("description", HclText.String(description))
            .Set("vpc_id", Vpc()));

    private void WriteDataSecurityGroup(Node node, string id)
    {
        WriteSecurityGroup(id, node.Slug + "-access", $"Access to {node.Slug}");
        Note("The security groups of databases and caches accept no traffic. Add an ingress rule for each component that uses one, from that component's security group.");
    }

    private void WriteDatabase(TerraformComponent component, string id)
    {
        Node node = component.Node;
        bool sqlServer = component.Kind == TerraformKind.RdsSqlServer;
        if (Once("db-subnets"))
        {
            Main.Resource("aws_db_subnet_group", "this", b => b.Set("name", "var.name_prefix").Set("subnet_ids", PrivateSubnets()));
        }

        string engine = sqlServer
            ? Choice($"{id}_engine", $"SQL Server edition of {node.Name}: Express, Web, Standard or Enterprise.", ["sqlserver-ex", "sqlserver-web", "sqlserver-se", "sqlserver-ee"])
            : "\"postgres\"";
        string version = Variable(new TerraformVariable($"{id}_engine_version", "string", $"{(sqlServer ? "SQL Server" : "PostgreSQL")} version of {node.Name}, from the Amazon RDS documentation."));
        string instance = Variable(new TerraformVariable($"{id}_instance_class", "string", $"Instance class of {node.Name}, from the Amazon RDS documentation."));
        string storage = Variable(new TerraformVariable($"{id}_storage_gib", "number", $"Storage of {node.Name}, in GiB.") { Condition = $"var.{id}_storage_gib >= 20", ConditionMessage = "Use 20 GiB or more." });
        string username = Variable(new TerraformVariable($"{id}_username", "string", $"Administrator login of {node.Name}. Amazon RDS creates the password and keeps it in Secrets Manager."));
        Main.Comment(node.Name);
        WriteDataSecurityGroup(node, id);
        Main.Resource("aws_db_instance", id, b =>
        {
            string name = Name("database", node.Slug, DatabaseNameLength);
            b.Set("identifier", name)
                .Set("engine", engine)
                .Set("engine_version", version)
                .Set("instance_class", instance)
                .Set("allocated_storage", storage)
                .Set("storage_encrypted", "true")
                .Set("username", username)
                .Set("manage_master_user_password", "true")
                .Set("db_subnet_group_name", "aws_db_subnet_group.this.name")
                .Set("vpc_security_group_ids", $"[aws_security_group.{id}.id]")
                .Set("final_snapshot_identifier", name[..^1] + "-final\"");
            if (sqlServer)
            {
                b.Set("license_model", "\"license-included\"");
            }
            else
            {
                b.Set("db_name", HclText.String(HclText.Identifier(node.Slug)));
            }
        });
        Output($"{id}_secret_arn", $"Secrets Manager secret with the administrator password of {node.Name}.", $"aws_db_instance.{id}.master_user_secret[0].secret_arn");
        if (sqlServer)
        {
            Note($"RDS for SQL Server starts without a database. Create the one for {Cascade.Planning.Package.MarkdownText.Text(node.Name)} after the first deployment.");
        }

        Note(BackupNote("`backup_retention_period`"));
        Note(DeletionNote);
    }

    private void WriteCache(Node node, string id)
    {
        if (Once("cache-subnets"))
        {
            Main.Resource("aws_elasticache_subnet_group", "this", b => b.Set("name", "var.name_prefix").Set("subnet_ids", PrivateSubnets()));
        }

        string version = Variable(new TerraformVariable($"{id}_engine_version", "string", $"Valkey version of {node.Name}, from the Amazon ElastiCache documentation."));
        string type = Variable(new TerraformVariable($"{id}_node_type", "string", $"Node type of {node.Name}, from the Amazon ElastiCache documentation."));
        string nodes = Variable(new TerraformVariable($"{id}_nodes", "number", $"Number of {node.Name} nodes. Two or more allow automatic failover.") { Condition = $"var.{id}_nodes >= 1 && var.{id}_nodes <= 6", ConditionMessage = "Use 1 to 6 nodes." });
        (string token, string tokenVersion) = Secret($"{id}_auth_token", $"Password that clients of {node.Name} send.", $"length(var.{id}_auth_token) >= 16 && length(var.{id}_auth_token) <= 128", "Use 16 to 128 characters.");
        Main.Comment(node.Name);
        WriteDataSecurityGroup(node, id);
        Main.Resource("aws_elasticache_replication_group", id, b => b
            .Set("replication_group_id", Name("cache", node.Slug, CacheNameLength))
            .Set("description", HclText.String($"Cache {node.Slug}"))
            .Set("engine", "\"valkey\"")
            .Set("engine_version", version)
            .Set("node_type", type)
            .Set("num_cache_clusters", nodes)
            .Set("automatic_failover_enabled", $"{nodes} > 1")
            .Set("at_rest_encryption_enabled", "true")
            .Set("transit_encryption_enabled", "true")
            .Set("auth_token_wo", token)
            .Set("auth_token_wo_version", tokenVersion)
            .Set("subnet_group_name", "aws_elasticache_subnet_group.this.name")
            .Set("security_group_ids", $"[aws_security_group.{id}.id]"));
    }

    private void WriteBucket(Node node, string id) => Main
        .Comment(node.Name)
        .Resource("aws_s3_bucket", id, b => b.Set("bucket", Name("bucket", node.Slug, BucketNameLength)))
        .Resource("aws_s3_bucket_public_access_block", id, b => b
            .Set("bucket", $"aws_s3_bucket.{id}.id")
            .Set("block_public_acls", "true")
            .Set("block_public_policy", "true")
            .Set("ignore_public_acls", "true")
            .Set("restrict_public_buckets", "true"));

    private void WriteQueues(BrokerNode broker)
    {
        Main.Comment(broker.Name);
        foreach (Channel channel in broker.Spec.Channels)
        {
            if (channel.Type == ChannelType.Topic)
            {
                LeaveOut($"Topic {channel.Name} of {broker.Name}: Amazon SQS has queues only.");
                continue;
            }

            // A queue name has letters, digits, hyphens and underscores, so the dots of a channel name become hyphens.
            string slug = channel.Name.Replace('.', '-');
            string id = Unique(HclText.Identifier($"{broker.Slug}-{slug}"));
            if (!channel.DeadLetter)
            {
                LeaveOut($"Delivery limit of {channel.Name} ({Number(channel.MaxDeliveries)}): Amazon SQS applies one only with a dead-letter queue, which the design does not have.");
                Main.Resource("aws_sqs_queue", id, b => b.Set("name", Name("queue", slug, QueueNameLength)));
                continue;
            }

            string dead = Unique($"{id}_dead_letter");
            Main.Resource("aws_sqs_queue", dead, b => b.Set("name", Name("queue", slug + "-dead-letter", QueueNameLength)))
                .Resource("aws_sqs_queue", id, b => b
                    .Set("name", Name("queue", slug, QueueNameLength))
                    .Blank()
                    .SetObject("redrive_policy", r => r
                        .Set("deadLetterTargetArn", $"aws_sqs_queue.{dead}.arn")
                        .Set("maxReceiveCount", Number(channel.MaxDeliveries)), "jsonencode({", "})"));
        }
    }
}
