namespace Cascade.Generation.Adapters;

/// <summary>Generates the files that run the generated code on one deployment target.</summary>
internal interface IDeploymentAdapter
{
    /// <summary>Deployment target id from providers.json, for example local.</summary>
    string Target { get; }

    /// <summary>Messaging transports the code adapter must implement for this target.</summary>
    IReadOnlyList<string> RequiredTransports { get; }

    /// <summary>Renders the target's files into the context.</summary>
    void Emit(RenderContext context);
}
