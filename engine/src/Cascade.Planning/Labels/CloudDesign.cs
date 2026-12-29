using Cascade.Catalog;
using Cascade.Catalog.Data;

namespace Cascade.Planning.Labels;

/// <summary>
/// How cloud services are named and drawn. The web app does the same in <c>studio/cloudServices.ts</c>,
/// and the exported diagrams are compared with the canvas.
/// </summary>
internal static class CloudDesign
{
    /// <summary>The name of a service whose service has not been chosen and that runs nothing.</summary>
    public const string Unnamed = "Service not chosen";

    /// <summary>
    /// Whether the design says more than where each component runs: it draws a service on a page, has a connection,
    /// or a service that is more than the host of one component. Plans without any of it stay as they were.
    /// </summary>
    public static bool InUse(CascadeDocument document) =>
        document.Pages.Any(p => p.Layout.Services is { Count: > 0 })
        || document.Design.Delivery.Connections.Count > 0
        || document.Design.Delivery.Services.Any(s => s.NodeIds.Count != 1 || s.Name is not null || s.CustomService is not null
            || s.Notes is not null || s.GroupId is not null || s.Environments.Count > 0);

    /// <summary>The user's name for a service, else the components it runs, else the service itself.</summary>
    public static string Name(CascadeDocument document, CloudService service) => Name(
        service.Name, [.. service.NodeIds.Select(id => document.Nodes.FirstOrDefault(n => n.Id == id)?.Name).OfType<string>()], service.CustomService, service.MappingId);

    /// <summary>The same name, from a service's own fields and the names of its components.</summary>
    public static string Name(string? name, IReadOnlyList<string> components, string? customService, string? mappingId) =>
        name ?? (components.Count > 0 ? string.Join(", ", components) : ServiceLabel(customService, mappingId) ?? Unnamed);

    /// <summary>What the service is: the catalog's name, or the user's words; null while none is chosen.</summary>
    public static string? ServiceLabel(string? customService, string? mappingId) =>
        customService ?? (mappingId is null ? null : Entry(mappingId)?.Label ?? mappingId);

    /// <summary>The second line of its card: what it is, or its category when the first line says that already.</summary>
    public static string Subtitle(CascadeDocument document, CloudService service)
    {
        string? label = ServiceLabel(service.CustomService, service.MappingId);
        string text = label is null
            ? service.Decision.Status == DecisionStatus.Delegated ? "Left to the coding agent" : Unnamed
            : label != Name(document, service) ? label
            : Entry(service.MappingId) is { } entry ? Category(entry.Category) : "Other service";
        return service.Decision.Status == DecisionStatus.Proposed ? $"Proposed: {text}" : text;
    }

    /// <summary>The generic icon it is drawn with.</summary>
    public static string Icon(CloudService service) => Entry(service.MappingId)?.Icon ?? "service";

    /// <summary>The color of its card.</summary>
    public static ColorToken Color(CloudService service) => Entry(service.MappingId)?.Category switch
    {
        "compute" => ColorToken.Green,
        "data" => ColorToken.Blue,
        "messaging" => ColorToken.Amber,
        _ => ColorToken.Slate,
    };

    /// <summary>The catalog's entry, or null.</summary>
    public static CloudServiceEntry? Entry(string? id) => CatalogSet.Embedded.Providers.FindService(id);

    private static string Category(string id) => id switch
    {
        "compute" => "Compute and containers",
        "data" => "Data and storage",
        "messaging" => "Messaging",
        "network" => "Network",
        "security" => "Security and identity",
        "ai" => "AI",
        "monitoring" => "Monitoring",
        _ => throw new ArgumentOutOfRangeException(nameof(id)),
    };
}
