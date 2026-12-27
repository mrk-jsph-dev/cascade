namespace Cascade.Model;

/// <summary>One component on the cloud service that runs it: a view of the design, never stored.</summary>
/// <param name="ServiceIndex">Index of the service in <see cref="Delivery.Services"/>.</param>
/// <param name="NodeId">The component.</param>
/// <param name="Service">The service that runs it.</param>
public sealed record HostingResource(int ServiceIndex, string NodeId, CloudService Service)
{
    /// <summary>The catalog service, when the design names one.</summary>
    public string? MappingId => Service.MappingId;

    /// <summary>Provenance of the service choice.</summary>
    public Decision Decision => Service.Decision;

    /// <summary>Replica bounds, for container hosting.</summary>
    public HostingScaling? Scaling => Service.Scaling;

    /// <summary>HTTP reachability, for container hosting.</summary>
    public IngressExposure? Ingress => Service.Ingress;

    /// <summary>Every component that runs on a service of <paramref name="delivery"/>, in service order.</summary>
    public static IReadOnlyList<HostingResource> Of(Delivery delivery)
    {
        ArgumentNullException.ThrowIfNull(delivery);
        return [.. delivery.Services.SelectMany((service, s) => service.NodeIds.Select(id => new HostingResource(s, id, service)))];
    }
}
