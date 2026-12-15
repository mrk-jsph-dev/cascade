using System.Text;
using System.Text.Json;
using Cascade.Generation.Adapters;
using Cascade.Generation.Ir;
using Cascade.Generation.Planning;
using Scriban.Runtime;

namespace Cascade.Generation.Dotnet;

/// <summary>
/// The .NET code adapter: a solution with central package management, one ASP.NET Core project per
/// gateway, service and worker, shared contract, hosting and messaging libraries, and tests.
/// </summary>
internal sealed class DotnetAdapter : IGeneratorAdapter
{
    public string Id => "dotnet";

    public void Emit(RenderContext context)
    {
        SolutionIr solution = context.Solution;
        ScriptModel model = context.Model;
        ScriptObject root = model.Root();
        EmitRoot(context, solution, root);
        EmitShared(context, solution, root);
        foreach (ProjectIr project in solution.Projects)
        {
            if (project.Kind == "gateway")
            {
                EmitGateway(context, model, project);
            }
            else
            {
                EmitComponent(context, model, project);
            }
        }

        if (solution.Externals.Count > 0)
        {
            EmitStubs(context, model, solution);
        }

        if (solution.Include.Tests)
        {
            EmitTests(context, model, solution);
        }
    }

    private static void EmitRoot(RenderContext context, SolutionIr solution, ScriptObject root)
    {
        context.Render("root/global.json.sbn", "global.json", root);
        context.Render("root/Directory.Build.props.sbn", "Directory.Build.props", root);
        context.Render("root/Directory.Packages.props.sbn", "Directory.Packages.props", root);
        context.Render("root/Solution.slnx.sbn", $"{solution.Name}.slnx", root);
        context.Render("root/gitignore.sbn", ".gitignore", root);
        context.Render("root/dockerignore.sbn", ".dockerignore", root);
        context.Render("root/editorconfig.sbn", ".editorconfig", root);
        context.Render("root/README.md.sbn", "README.md", root);
        if (solution.UsesEfCore)
        {
            context.Render("root/dotnet-tools.json.sbn", ".config/dotnet-tools.json", root);
        }

        if (solution.Include.DevContainer)
        {
            context.Render("root/devcontainer.json.sbn", ".devcontainer/devcontainer.json", root);
        }

        if (solution.Include.Ci)
        {
            context.Render("root/ci.yml.sbn", ".github/workflows/ci.yml", root);
        }
    }

    private static void EmitShared(RenderContext context, SolutionIr solution, ScriptObject root)
    {
        string contractsName = solution.Name + DotnetPackagePlanner.ContractsSuffix;
        string contracts = $"src/{contractsName}";
        context.Render("shared/contracts/Shared.Contracts.csproj.sbn", $"{contracts}/{contractsName}.csproj", root);
        context.Render("shared/contracts/ContractJson.cs.sbn", $"{contracts}/ContractJson.cs", root);
        context.Render("shared/contracts/ContractSamples.cs.sbn", $"{contracts}/Samples/ContractSamples.cs", root);
        foreach (ContractIr contract in solution.Contracts)
        {
            context.Render("shared/contracts/Contract.cs.sbn", $"{contracts}/{contract.Name}.cs", context.Model.Root(("contract", context.Model.ContractModel(contract))), UsersOf(solution, contract));
        }

        string defaultsName = solution.Name + DotnetPackagePlanner.DefaultsSuffix;
        string defaults = $"src/{defaultsName}";
        context.Render("shared/defaults/Shared.ServiceDefaults.csproj.sbn", $"{defaults}/{defaultsName}.csproj", root);
        context.Render("shared/defaults/ServiceDefaultsExtensions.cs.sbn", $"{defaults}/ServiceDefaultsExtensions.cs", root);
        context.Render("shared/defaults/HealthProbe.cs.sbn", $"{defaults}/HealthProbe.cs", root);
        context.Render("shared/defaults/OperationResult.cs.sbn", $"{defaults}/OperationResult.cs", root);
        context.Render("shared/defaults/HttpClientBaseAddress.cs.sbn", $"{defaults}/HttpClientBaseAddress.cs", root);
        if (solution.Projects.Any(p => p.Persistence == "dapper"))
        {
            context.Render("shared/defaults/DbDataSourceHealthCheck.cs.sbn", $"{defaults}/DbDataSourceHealthCheck.cs", root);
        }

        if (!solution.UsesMessaging)
        {
            return;
        }

        string messagingName = solution.Name + DotnetPackagePlanner.MessagingSuffix;
        string messaging = $"src/{messagingName}";
        context.Render("shared/messaging/Shared.Messaging.csproj.sbn", $"{messaging}/{messagingName}.csproj", root);
        string[] files =
        [
            "ExchangeTopology.cs", "QueueTopology.cs", "TopologyDeclarer.cs", "RabbitMqOptions.cs",
            "RabbitMqConnection.cs", "IMessagePublisher.cs", "OutgoingMessage.cs", "RabbitMqPublisher.cs", "IMessageHandler.cs",
            "MessageContext.cs", "RabbitMqConsumer.cs", "IOutboxStore.cs", "OutboxDispatcher.cs", "ExchangeRegistry.cs",
            "RabbitMqHealthCheck.cs", "MessagingExtensions.cs",
        ];
        foreach (string file in files)
        {
            context.Render($"shared/messaging/{file}.sbn", $"{messaging}/{file}", root);
        }
    }

    private static void EmitGateway(RenderContext context, ScriptModel model, ProjectIr project)
    {
        string dir = $"src/{project.Name}";
        ScriptObject root = model.Root(("project", model.ProjectModel(project)));
        context.Render("gateway/Gateway.csproj.sbn", $"{dir}/{project.Name}.csproj", root, project.NodeId);
        context.Render("gateway/Program.cs.sbn", $"{dir}/Program.cs", root, project.NodeId);
        context.Render("component/appsettings.json.sbn", $"{dir}/appsettings.json", root, project.NodeId);
        context.Add($"{dir}/appsettings.Development.json", DevelopmentSettings(context.Solution, project), project.NodeId);
        context.Render("component/Dockerfile.sbn", $"{dir}/Dockerfile", root, project.NodeId);
    }

    private static void EmitComponent(RenderContext context, ScriptModel model, ProjectIr project)
    {
        string dir = $"src/{project.Name}";
        string node = project.NodeId;
        ScriptObject projectModel = model.ProjectModel(project);
        ScriptObject root = model.Root(("project", projectModel));
        bool dapper = project.Persistence == "dapper";
        context.Render("component/Project.csproj.sbn", $"{dir}/{project.Name}.csproj", root, node);
        context.Render("component/Program.cs.sbn", $"{dir}/Program.cs", root, node);
        context.Render("component/appsettings.json.sbn", $"{dir}/appsettings.json", root, node);
        context.Add($"{dir}/appsettings.Development.json", DevelopmentSettings(context.Solution, project), node);
        context.Render("component/Dockerfile.sbn", $"{dir}/Dockerfile", root, node);

        foreach (ScriptObject op in Items(projectModel, "http_operations").Concat(Items(projectModel, "message_operations")))
        {
            context.Render("component/Handler.cs.sbn", $"{dir}/Operations/{op["name"]}Handler.cs", model.Root(("project", projectModel), ("op", op), ("dapper", dapper)), node);
        }

        if (project.Kind == "service" && project.HttpOperations.Any())
        {
            if (project.Api == "controllers")
            {
                context.Render("component/Controller.cs.sbn", $"{dir}/Controllers/{project.Name}Controller.cs", root, node);
            }
            else
            {
                context.Render("component/Endpoints.cs.sbn", $"{dir}/Endpoints/{project.Name}Endpoints.cs", root, node);
            }
        }

        if (project.Validation == "fluentvalidation")
        {
            foreach (ContractIr contract in project.ValidatedContracts)
            {
                context.Render("component/Validator.cs.sbn", $"{dir}/Validation/{contract.Name}Validator.cs", model.Root(("project", projectModel), ("contract", model.ContractModel(contract))), node);
            }
        }

        foreach (ScriptObject client in Items(projectModel, "clients"))
        {
            ScriptObject clientRoot = model.Root(("project", projectModel), ("client", client));
            context.Render("component/Client.cs.sbn", $"{dir}/Clients/{client["class_name"]}.cs", clientRoot, node);
            context.Render("component/ClientOptions.cs.sbn", $"{dir}/Clients/{client["class_name"]}Options.cs", clientRoot, node);
        }

        if (project.Clients.Any(c => c.External))
        {
            context.Render("component/ExternalRequest.cs.sbn", $"{dir}/Clients/ExternalRequest.cs", root, node);
        }

        if (project.UsesMessaging)
        {
            context.Render("component/Topology.cs.sbn", $"{dir}/Messaging/Topology.cs", root, node);
        }

        EmitData(context, model, project, projectModel, dir);
    }

    private static void EmitData(RenderContext context, ScriptModel model, ProjectIr project, ScriptObject projectModel, string dir)
    {
        if (project.DataSources.Count == 0)
        {
            return;
        }

        string node = project.NodeId;
        bool dapper = project.Persistence == "dapper";
        ScriptObject root = model.Root(("project", projectModel));
        context.Render("data/common/SampleRecord.cs.sbn", $"{dir}/Data/SampleRecord.cs", root, node);
        context.Render("data/common/DatabaseMigrations.cs.sbn", $"{dir}/Data/DatabaseMigrations.cs", root, node);
        if (project.HasOutbox)
        {
            context.Render("data/common/OutboxMessage.cs.sbn", $"{dir}/Data/OutboxMessage.cs", root, node);
        }

        if (project.HasInbox)
        {
            context.Render("data/common/InboxMessage.cs.sbn", $"{dir}/Data/InboxMessage.cs", root, node);
            context.Render("data/common/DevInboxEndpoints.cs.sbn", $"{dir}/Endpoints/DevInboxEndpoints.cs", root, node);
        }

        List<ScriptObject> sources = [.. Items(projectModel, "data_sources")];
        for (int i = 0; i < project.DataSources.Count; i++)
        {
            DataSourceIr source = project.DataSources[i];
            ScriptObject sourceModel = sources[i];
            ScriptObject sourceRoot = model.Root(("project", projectModel), ("source", sourceModel), ("q", sourceModel["q"]));
            string[] nodes = [node, source.Database.NodeId];
            if (dapper)
            {
                context.Render("data/dapper/Database.cs.sbn", $"{dir}/Data/{source.ClassName}.cs", sourceRoot, nodes);
                context.Render("data/dapper/Migrator.cs.sbn", $"{dir}/Data/{source.ClassName}Migrator.cs", sourceRoot, nodes);
                context.Render(
                    source.Database.IsPostgres ? "data/dapper/postgres.sql.sbn" : "data/dapper/sqlserver.sql.sbn",
                    $"{dir}/Data/Migrations/{source.Name}/0001_create_tables.sql",
                    sourceRoot,
                    nodes);
                if (source.HasOutbox)
                {
                    context.Render("data/dapper/OutboxStore.cs.sbn", $"{dir}/Data/{source.Name}OutboxStore.cs", sourceRoot, nodes);
                }
            }
            else
            {
                context.Render("data/efcore/DbContext.cs.sbn", $"{dir}/Data/{source.ClassName}.cs", sourceRoot, nodes);
                if (source.HasOutbox)
                {
                    context.Render("data/efcore/OutboxStore.cs.sbn", $"{dir}/Data/{source.Name}OutboxStore.cs", sourceRoot, nodes);
                }

                EfMigrations.Emit(context, project, source, sourceRoot, dir);
            }
        }
    }

    private static void EmitStubs(RenderContext context, ScriptModel model, SolutionIr solution)
    {
        const string dir = "src/" + DotnetPackagePlanner.StubsProject;
        string[] nodes = [.. solution.Externals.Select(e => e.NodeId)];
        var stub = new ScriptObject
        {
            ["name"] = DotnetPackagePlanner.StubsProject,
            ["runtime_image"] = solution.Images.First(i => i.Id == "dotnet-aspnet").Reference,
            ["dockerfile_projects"] = ScriptModel.Array(new[]
            {
                $"src/{solution.Name}{DotnetPackagePlanner.DefaultsSuffix}/{solution.Name}{DotnetPackagePlanner.DefaultsSuffix}.csproj",
                $"{dir}/{DotnetPackagePlanner.StubsProject}.csproj",
            }.Select(path => new ScriptObject { ["file"] = path, ["directory"] = path[..(path.LastIndexOf('/') + 1)] })),
        };
        ScriptObject root = model.Root(("project", stub));
        context.Render("stubs/Dev.ExternalStubs.csproj.sbn", $"{dir}/{DotnetPackagePlanner.StubsProject}.csproj", root, nodes);
        context.Render("stubs/Program.cs.sbn", $"{dir}/Program.cs", root, nodes);
        context.Render("component/Dockerfile.sbn", $"{dir}/Dockerfile", root, nodes);
    }

    private static void EmitTests(RenderContext context, ScriptModel model, SolutionIr solution)
    {
        foreach ((string name, string description, string template, string file) in new[]
        {
            (DotnetPackagePlanner.ContractTestsProject, "Contract serialization tests.", "tests/ContractJsonTests.cs.sbn", "ContractJsonTests.cs"),
            (DotnetPackagePlanner.SmokeTestsProject, "End-to-end tests against the running Compose stack; skipped unless SMOKE_TESTS=1.", "tests/SmokeTests.cs.sbn", "SmokeTests.cs"),
        })
        {
            ScriptObject root = model.Root(("test", new ScriptObject { ["description"] = description }));
            context.Render("tests/TestProject.csproj.sbn", $"tests/{name}/{name}.csproj", root);
            context.Render(template, $"tests/{name}/{file}", root, [.. solution.Projects.Select(p => p.NodeId)]);
        }
    }

    private static IEnumerable<ScriptObject> Items(ScriptObject model, string member) =>
        ((ScriptArray)model[member]!).Cast<ScriptObject>();

    private static string[] UsersOf(SolutionIr solution, ContractIr contract) =>
        [.. solution.Projects
            .Where(p => p.Operations.Any(o => o.Http?.RequestContract == contract.Name || o.ResponseContract == contract.Name
                || o.Message?.Contract == contract.Name || o.Steps.Any(s => s.Contract == contract.Name)))
            .Select(p => p.NodeId)];

    /// <summary>
    /// Settings for running a component with <c>dotnet run</c> next to the Compose stack: other
    /// components and external stubs on their published localhost ports. Connection strings are
    /// left to user secrets, because they carry passwords.
    /// </summary>
    private static string DevelopmentSettings(SolutionIr solution, ProjectIr project)
    {
        using var buffer = new MemoryStream();
        using (var json = new Utf8JsonWriter(buffer, new JsonWriterOptions { Indented = true, IndentSize = 2, NewLine = "\n" }))
        {
            json.WriteStartObject();
            json.WriteStartObject("Logging");
            json.WriteStartObject("LogLevel");
            json.WriteString("Default", "Information");
            json.WriteString("Microsoft.AspNetCore", "Warning");
            json.WriteEndObject();
            json.WriteEndObject();
            foreach (HttpClientIr client in project.Clients.Where(c => c.External))
            {
                json.WriteString(client.EnvironmentVariable, $"http://localhost:{StubsPort}/{client.TargetSlug}/");
            }

            if (project.Clients.Any(c => !c.External))
            {
                json.WriteStartObject("Services");
                foreach (HttpClientIr client in project.Clients.Where(c => !c.External))
                {
                    json.WriteStartObject(client.ConfigSection["Services:".Length..]);
                    json.WriteString("BaseUrl", $"http://localhost:{solution.Projects.First(p => p.Slug == client.TargetSlug).HostPort}/");
                    json.WriteEndObject();
                }

                json.WriteEndObject();
            }

            if (project.Clusters.Count > 0)
            {
                json.WriteStartObject("ReverseProxy");
                json.WriteStartObject("Clusters");
                foreach (GatewayClusterIr cluster in project.Clusters)
                {
                    json.WriteStartObject(cluster.ClusterId);
                    json.WriteStartObject("Destinations");
                    json.WriteStartObject("primary");
                    json.WriteString("Address", $"http://localhost:{solution.Projects.First(p => p.Slug == cluster.ClusterId).HostPort}/");
                    json.WriteEndObject();
                    json.WriteEndObject();
                    json.WriteEndObject();
                }

                json.WriteEndObject();
                json.WriteEndObject();
            }

            json.WriteEndObject();
        }

        return Encoding.UTF8.GetString(buffer.ToArray()) + "\n";
    }

    /// <summary>Host port of the external stubs, published by the Compose file.</summary>
    public const int StubsPort = 5100;
}
