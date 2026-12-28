using Cascade.Catalog;
using Cascade.Catalog.Resolution;
using static System.FormattableString;

namespace Cascade.Validation.Rules;

internal sealed class ComponentWithoutServiceRule() : ValidationRule(
    "CAS-W017",
    "Component has no cloud service",
    RuleScope.Model,
    IssueSeverity.Warning,
    "The cloud design does not say where the component runs, so the coding agent would have to choose a service for it.",
    DesignArea.Cloud)
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        CascadeDocument document = context.Document;
        IReadOnlyList<CloudService> services = document.Design.Delivery.Services;
        if (services.Count == 0)
        {
            return;
        }

        // A mobile app runs on its users' phones, and nobody in this design hosts traffic sources and external systems.
        var hosted = new HashSet<string>(services.SelectMany(s => s.NodeIds), StringComparer.Ordinal);
        int[] missing = [.. Enumerable.Range(0, document.Nodes.Count)
            .Where(n => document.Nodes[n] is not MobileAppNode && HostingSemantics.Of(document.Nodes[n]) is not null && !hosted.Contains(document.Nodes[n].Id))];
        if (missing.Length == 0)
        {
            return;
        }

        // One issue for all of them: a design that is only partly filled in would otherwise list every component.
        string names = string.Join(", ", missing.Take(3).Select(n => document.Nodes[n].Name));
        string more = missing.Length > 3 ? Invariant($" and {missing.Length - 3} more") : string.Empty;
        report.AddForNode(
            $"No cloud service runs {names}{more}.",
            document.Nodes[missing[0]].Id,
            ValidationContext.NodePath(missing[0]));
    }
}

internal sealed class UnusedServiceRule() : ValidationRule(
    "CAS-W018",
    "Service is used nowhere",
    RuleScope.Model,
    IssueSeverity.Warning,
    "The service is switched off in every environment, so the plan describes something that is never created.",
    DesignArea.Cloud)
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        Delivery delivery = context.Document.Design.Delivery;
        for (int s = 0; s < delivery.Services.Count; s++)
        {
            CloudService service = delivery.Services[s];
            if (delivery.Environments.Count > 0
                && delivery.Environments.All(e => service.Environments.Any(x => x.EnvironmentId == e.Id && !x.Used)))
            {
                report.AddForNode($"{CloudNames.Of(context, service)} is not used in any environment.", null, Invariant($"/design/delivery/services/{s}/environments"));
            }
        }
    }
}

internal sealed class ProductionCopiesRule() : ValidationRule(
    "CAS-W019",
    "Production can run with too few copies",
    RuleScope.Model,
    IssueSeverity.Warning,
    "With a single copy, the app stops when that copy or its zone fails. Microsoft advises at least 2 replicas for Azure Container Apps to spread them over zones, and Google advises considering at least 3 minimum instances for a highly available Cloud Run service.",
    DesignArea.Cloud,
    ["https://learn.microsoft.com/azure/reliability/reliability-container-apps", "https://docs.cloud.google.com/run/docs/configuring/min-instances"],
    "2026-12-28")
{
    // Only services whose provider states a number for the minimum. The others are left to the plan's reader.
    // Google words its number as one to consider, so the two messages differ.
    private static (int Copies, string Advice)? Advised(string? mappingId) => mappingId switch
    {
        "azure-container-apps" or "azure-container-apps-yarp" => (2, "Microsoft advises at least 2"),
        "gcp-cloud-run" or "gcp-cloud-run-yarp" => (3, "Google advises considering at least 3"),
        _ => null,
    };

    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        Delivery delivery = context.Document.Design.Delivery;
        for (int s = 0; s < delivery.Services.Count; s++)
        {
            CloudService service = delivery.Services[s];
            if (Advised(service.MappingId) is not { } advised)
            {
                continue;
            }

            foreach (DeliveryEnvironment environment in delivery.Environments.Where(e => e.Kind == EnvironmentKind.Production))
            {
                ServiceEnvironment? there = service.Environments.FirstOrDefault(e => e.EnvironmentId == environment.Id);
                if (there is { Used: false } || (there?.Scaling ?? service.Scaling) is not { } scaling || scaling.MinReplicas >= advised.Copies)
                {
                    continue;
                }

                report.AddForNode(
                    Invariant($"{CloudNames.Of(context, service)} can run with {scaling.MinReplicas} {(scaling.MinReplicas == 1 ? "copy" : "copies")} in {environment.Name}. {advised.Advice} for high availability."),
                    null,
                    Invariant($"/design/delivery/services/{s}/scaling"));
            }
        }
    }
}

internal sealed class ServiceStandsAloneRule() : ValidationRule(
    "CAS-I003",
    "Service stands alone",
    RuleScope.Model,
    IssueSeverity.Info,
    "Nothing runs on the service and it connects to nothing, so the plan cannot say what it is for.",
    DesignArea.Cloud)
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        Delivery delivery = context.Document.Design.Delivery;
        if (delivery.Services.Count < 2)
        {
            return;
        }

        for (int s = 0; s < delivery.Services.Count; s++)
        {
            CloudService service = delivery.Services[s];

            // Networks, secret stores and monitoring serve the whole design, so a connection would add nothing.
            // Whether a service in the user's own words does too is not known.
            bool shared = CatalogSet.Embedded.Providers.FindService(service.MappingId)?.Category is not ("compute" or "data" or "messaging" or "ai");
            if (!shared && service.NodeIds.Count == 0 && service.Notes is null
                && !delivery.Connections.Any(c => c.From == service.Id || c.To == service.Id))
            {
                report.AddForNode($"{CloudNames.Of(context, service)} runs nothing and connects to nothing. Connect it, or say in its notes what it is for.", null, Invariant($"/design/delivery/services/{s}"));
            }
        }
    }
}

internal sealed class NoMonitoringRule() : ValidationRule(
    "CAS-I004",
    "No monitoring service",
    RuleScope.Model,
    IssueSeverity.Info,
    "Without monitoring, users may notice a failure before you do. The guidance of all three clouds asks for monitoring data, such as metrics and logs, from the parts of a system.",
    DesignArea.Cloud,
    [
        "https://docs.aws.amazon.com/wellarchitected/latest/framework/rel06-bp01.html",
        "https://learn.microsoft.com/azure/well-architected/operational-excellence/observability",
        "https://docs.cloud.google.com/architecture/framework/reliability/observability",
    ],
    "2026-12-28")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        Delivery delivery = context.Document.Design.Delivery;
        if (delivery.Target is DeliveryTarget.Azure or DeliveryTarget.Aws or DeliveryTarget.Gcp
            && delivery.Services.Count > 0
            && delivery.Services.All(s => s.CustomService is null && CatalogSet.Embedded.Providers.FindService(s.MappingId)?.Category != "monitoring"))
        {
            report.AddForNode("No service in this design collects metrics, logs or traces.", null, "/design/delivery/services");
        }
    }
}

internal sealed class CredentialsNotDescribedRule() : ValidationRule(
    "CAS-I005",
    "Handling of credentials is not described",
    RuleScope.Model,
    IssueSeverity.Info,
    "A password in code or a configuration file is easy to disclose and hard to change. AWS advises short-lived credentials where the workload supports them, and a secrets service for the rest.",
    DesignArea.Cloud,
    ["https://docs.aws.amazon.com/wellarchitected/latest/framework/sec02-bp03.html"],
    "2026-12-28")
{
    private static readonly HashSet<string> SecretStores = new(["azure-key-vault", "aws-secrets-manager", "gcp-secret-manager"], StringComparer.Ordinal);

    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        IReadOnlyList<CloudService> services = context.Document.Design.Delivery.Services;
        if (services.Any(s => s.CustomService is not null || (s.MappingId is { } id && SecretStores.Contains(id))))
        {
            return;
        }

        for (int s = 0; s < services.Count; s++)
        {
            // Databases and caches ask for credentials. The services used through the cloud's own identities do not.
            if (services[s].Notes is null
                && CatalogSet.Embedded.Providers.FindService(services[s].MappingId)?.Runs?.Any(r => r.StartsWith("database:", StringComparison.Ordinal) || r.StartsWith("cache:", StringComparison.Ordinal)) == true)
            {
                report.AddForNode(
                    $"How do apps sign in to {CloudNames.Of(context, services[s])}? Add a secrets service, or describe it in the notes, for example with short-lived identities.",
                    null,
                    Invariant($"/design/delivery/services/{s}/notes"));
                return;
            }
        }
    }
}

/// <summary>What a service is called in a message: its own name, the components it runs, or the service.</summary>
internal static class CloudNames
{
    public static string Of(ValidationContext context, CloudService service)
    {
        string label = service.CustomService ?? CatalogSet.Embedded.Providers.FindService(service.MappingId)?.Label ?? "A service that is not chosen yet";
        string components = string.Join(", ", service.NodeIds.Select(id => context.FindNode(id)?.Name ?? id));
        return service.Name ?? (components.Length > 0 ? $"{label} for {components}" : label);
    }
}
