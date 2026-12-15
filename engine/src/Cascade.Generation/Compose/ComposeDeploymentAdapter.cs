using Cascade.Generation.Adapters;

namespace Cascade.Generation.Compose;

/// <summary>Local deployment: a Docker Compose stack with infrastructure containers and one container per component.</summary>
internal sealed class ComposeDeploymentAdapter : IDeploymentAdapter
{
    public string Target => "local";

    public IReadOnlyList<string> RequiredTransports { get; } = ["rabbitmq"];

    public void Emit(RenderContext context)
    {
        context.Render("root/docker-compose.yml.sbn", "docker-compose.yml", context.Model.Root(), [.. context.Solution.Projects.Select(p => p.NodeId)]);
        context.Render("root/env.example.sbn", ".env.example", context.Model.Root());
    }
}
