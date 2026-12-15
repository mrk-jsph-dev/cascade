using System.Globalization;
using Cascade.Generation.Naming;

namespace Cascade.Generation.Ir;

internal sealed partial class IrBuilder
{
    private void BuildInfrastructure()
    {
        int postgres = 0;
        int sqlServer = 0;
        int brokers = 0;
        int caches = 0;
        foreach (Node node in _document.Nodes)
        {
            switch (node)
            {
                case DatabaseNode database:
                    bool isPostgres = database.Spec.Family == DatabaseFamily.PostgreSql;
                    _databases[database.Id] = new DatabaseIr
                    {
                        NodeId = database.Id,
                        Slug = database.Slug,
                        Title = database.Name,
                        Family = database.Spec.Family,
                        DatabaseName = Names.SnakeFromSlug(Names.TrimSuffix(database.Slug, "-database", "-db")),
                        HostPort = isPostgres ? PostgresPortBase + postgres++ : SqlServerPortBase + sqlServer++,
                        PoolSize = Math.Max(database.Spec.PoolSize, 1),
                    };
                    break;
                case BrokerNode broker:
                    _brokers[broker.Id] = new BrokerIr
                    {
                        NodeId = broker.Id,
                        Slug = broker.Slug,
                        Title = broker.Name,
                        ConnectionName = Names.FromSlug(broker.Slug),
                        AmqpHostPort = AmqpPortBase + brokers,
                        ManagementHostPort = ManagementPortBase + brokers,
                    };
                    brokers++;
                    break;
                case CacheNode cache:
                    _caches[cache.Id] = new CacheIr
                    {
                        NodeId = cache.Id,
                        Slug = cache.Slug,
                        Title = cache.Name,
                        ConnectionName = Names.FromSlug(cache.Slug),
                        TtlMs = Math.Max(cache.Spec.TtlMs, 1),
                        HostPort = CachePortBase + caches++,
                    };
                    break;
                default:
                    break;
            }
        }
    }

    private void BuildDataSources(ComponentContext context)
    {
        foreach (PersistenceEdge edge in _document.Edges.OfType<PersistenceEdge>().Where(e => e.Source.NodeId == context.Node.Id))
        {
            if (!_databases.TryGetValue(edge.Target.NodeId, out DatabaseIr? database))
            {
                continue;
            }

            DataSourceIr? existing = context.Sources.FirstOrDefault(s => s.Database.NodeId == database.NodeId);
            if (existing is null)
            {
                string name = Names.FromSlug(Names.TrimSuffix(database.Slug, "-database", "-db"));
                existing = new DataSourceIr
                {
                    ClassName = context.Persistence == "dapper" ? $"{name}Database" : $"{name}DbContext",
                    Name = name,
                    Variable = $"{Names.Camel(name)}Db",
                    ConnectionName = Names.FromSlug(database.Slug),
                    Database = database,
                    Schema = Names.SnakeFromSlug(context.Node.Slug),
                    HasOutbox = false,
                    HasInbox = false,
                    Tables = database.IsPostgres ? SnakeTables : PascalTables,
                };
                context.Sources.Add(existing);
            }

            context.SourcesByEdge[edge.Id] = existing;
        }
    }

    private static readonly TableNamesIr SnakeTables = new()
    {
        Records = "sample_records",
        Outbox = "outbox_messages",
        Inbox = "inbox_messages",
        Id = "id",
        Key = "key",
        Operation = "operation",
        Payload = "payload",
        CreatedAt = "created_at",
        MessageId = "message_id",
        Exchange = "exchange",
        RoutingKey = "routing_key",
        MessageType = "message_type",
        DispatchedAt = "dispatched_at",
        Consumer = "consumer",
        ProcessedAt = "processed_at",
        MigrationsTable = "schema_migrations",
        EfHistory = "__ef_migrations_history",
        ScriptName = "script_name",
        AppliedAt = "applied_at",
    };

    private static readonly TableNamesIr PascalTables = new()
    {
        Records = "SampleRecords",
        Outbox = "OutboxMessages",
        Inbox = "InboxMessages",
        Id = "Id",
        Key = "Key",
        Operation = "Operation",
        Payload = "Payload",
        CreatedAt = "CreatedAt",
        MessageId = "MessageId",
        Exchange = "Exchange",
        RoutingKey = "RoutingKey",
        MessageType = "MessageType",
        DispatchedAt = "DispatchedAt",
        Consumer = "Consumer",
        ProcessedAt = "ProcessedAt",
        MigrationsTable = "SchemaMigrations",
        EfHistory = "__EFMigrationsHistory",
        ScriptName = "ScriptName",
        AppliedAt = "AppliedAt",
    };

    private void BuildCaches(ComponentContext context)
    {
        foreach (CacheEdge edge in _document.Edges.OfType<CacheEdge>().Where(e => e.Source.NodeId == context.Node.Id))
        {
            if (!_caches.TryGetValue(edge.Target.NodeId, out CacheIr? cache))
            {
                continue;
            }

            CacheUseIr? use = context.Caches.FirstOrDefault(c => c.Cache.NodeId == cache.NodeId);
            if (use is null)
            {
                use = new CacheUseIr { Cache = cache, KeyPrefix = $"{context.Node.Slug}:" };
                context.Caches.Add(use);
            }

            context.CachesByEdge[edge.Id] = use;
        }

        if (context.Caches.Count > 1)
        {
            Note($"{context.Node.Name} uses several caches; generated code registers the first ({context.Caches[0].Cache.Title}) as its IDistributedCache.", context.Node.Id);
        }
    }

    private void BuildPublishers(ComponentContext context)
    {
        foreach (PublishEdge edge in _document.Edges.OfType<PublishEdge>().Where(e => e.Source.NodeId == context.Node.Id))
        {
            if (Node(edge.Target.NodeId) is not BrokerNode broker || broker.Spec.Channels.FirstOrDefault(c => c.Id == edge.Target.ChannelId) is not { } channel)
            {
                continue;
            }

            PublishTargetIr? existing = context.Publishers.FirstOrDefault(p => p.Exchange == channel.Name && p.BrokerSlug == broker.Slug);
            if (existing is null)
            {
                existing = new PublishTargetIr
                {
                    Field = ChannelField(channel.Name),
                    Exchange = channel.Name,
                    ExchangeType = channel.Type == ChannelType.Topic ? "fanout" : "direct",
                    RoutingKey = channel.Type == ChannelType.Topic ? string.Empty : channel.Name,
                    BrokerSlug = broker.Slug,
                };
                context.Publishers.Add(existing);
            }

            context.PublishersByEdge[edge.Id] = existing;
        }
    }

    private ConsumerTopologyIr ConsumerTopology(ComponentContext context, ConsumeEdge edge)
    {
        var broker = (BrokerNode)Node(edge.Source.NodeId);
        Channel channel = broker.Spec.Channels.First(c => c.Id == edge.Source.ChannelId);
        bool topic = channel.Type == ChannelType.Topic;

        // A topic gives every subscribing component its own queue; a queue channel is one queue that
        // all of its consumers compete for.
        string queue = topic ? $"{channel.Name}.{context.Node.Slug}" : channel.Name;
        if (channel.MaxDeliveries < 1)
        {
            Note($"{channel.Name} allows {channel.MaxDeliveries} deliveries; the queue allows one.", broker.Id);
        }

        return new ConsumerTopologyIr
        {
            Field = ChannelField(queue),
            Exchange = channel.Name,
            ExchangeType = topic ? "fanout" : "direct",
            RoutingKey = topic ? string.Empty : channel.Name,
            Queue = queue,
            DeliveryLimit = Math.Max(channel.MaxDeliveries, 1) - 1,
            DeadLetter = channel.DeadLetter,
            DeadLetterExchange = $"{queue}.dlx",
            DeadLetterQueue = $"{queue}.dlq",
            Prefetch = context.Concurrency,
            MaxLength = Math.Max(channel.Capacity, 1),
            Overflow = channel.Overflow == ChannelOverflow.Reject ? "reject-publish" : "drop-head",
            BrokerSlug = broker.Slug,
        };
    }

    /// <summary>orders.placed → OrdersPlaced; stock.reserved.fulfilment-worker → StockReservedFulfilmentWorker.</summary>
    private static string ChannelField(string name) =>
        string.Concat(name.Split(['.', '-'], StringSplitOptions.RemoveEmptyEntries).Select(Names.Pascal));

    private void BuildClients(ComponentContext context, ResiliencePolicy policy)
    {
        foreach (HttpEdge edge in _document.Edges.OfType<HttpEdge>().Where(e => e.Source.NodeId == context.Node.Id))
        {
            Node target = Node(edge.Target.NodeId);
            if (target is not (ServiceNode or ExternalNode))
            {
                continue;
            }

            string name = Names.FromSlug(target.Slug);
            bool external = target is ExternalNode;
            List<ClientOperationIr> operations = external ? [] : CalledOperations(context.Node, edge, (ServiceNode)target);
            var client = new HttpClientIr
            {
                ClassName = $"{name}Client",
                Variable = $"{Names.Camel(name)}Client",
                ConfigSection = $"Services:{name}",
                EnvironmentVariable = external ? ((ExternalNode)target).Spec.BaseUrlEnvVar : $"Services__{name}__BaseUrl",
                ComposeBaseUrl = external ? $"http://{StubHost}:8080/{target.Slug}/" : $"http://{target.Slug}:8080/",
                External = external,
                TargetSlug = target.Slug,
                TargetTitle = target.Name,
                Operations = operations,
                Resilience = BuildResilience(context.Node, policy, edge),
            };
            context.Clients.Add(client);
            context.ClientsByEdge[edge.Id] = client;
        }
    }

    private const string StubHost = "external-stubs";

    private List<ClientOperationIr> CalledOperations(Node caller, HttpEdge edge, ServiceNode target)
    {
        IReadOnlyList<Operation> callerOperations = caller switch
        {
            ServiceNode s => s.Spec.Operations,
            WorkerNode w => w.Spec.Operations,
            _ => [],
        };
        var called = callerOperations
            .SelectMany(o => o.Steps.OfType<CallStep>())
            .Where(s => s.EdgeId == edge.Id && s.OperationId is not null)
            .Select(s => s.OperationId!)
            .Distinct(StringComparer.Ordinal)
            .ToHashSet(StringComparer.Ordinal);
        return [.. target.Spec.Operations
            .Where(o => called.Contains(o.Id) && o.Trigger is HttpTrigger)
            .Select(o => ClientOperation(o, (HttpTrigger)o.Trigger))];
    }

    private ClientOperationIr ClientOperation(Operation operation, HttpTrigger http)
    {
        // Each route parameter is filled with the caller's resource id, escaped for the path.
        var uri = new System.Text.StringBuilder();
        bool hasParameters = false;
        foreach (string segment in http.Path.TrimStart('/').Split('/'))
        {
            if (uri.Length > 0)
            {
                uri.Append('/');
            }

            if (segment.StartsWith('{') && segment.EndsWith('}'))
            {
                uri.Append("{Uri.EscapeDataString(id.ToString())}");
                hasParameters = true;
            }
            else
            {
                uri.Append(segment);
            }
        }

        string verb = Verb(http.Method);
        return new ClientOperationIr
        {
            Name = Names.Pascal(operation.Name),
            Verb = verb,
            VerbPascal = string.Concat(verb[0].ToString(), verb[1..].ToLower(CultureInfo.InvariantCulture)),
            Path = http.Path,
            UriExpression = uri.ToString(),
            HasRouteParameters = hasParameters,
            RequestContract = http.RequestContractId is { } request ? _contracts[request].Name : null,
            ResponseContract = http.ResponseContractId is { } response ? _contracts[response].Name : null,
        };
    }
}
