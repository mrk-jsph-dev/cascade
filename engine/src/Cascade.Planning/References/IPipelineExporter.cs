namespace Cascade.Planning.References;

/// <summary>
/// Writes the pipeline of a design for one platform. The design names practices, not a platform's
/// features, so an exporter says which steps it can write; what it cannot write is never dropped.
/// </summary>
internal interface IPipelineExporter
{
    /// <summary>The platform it writes for.</summary>
    PipelinePlatform Platform { get; }

    /// <summary>
    /// Why <paramref name="step"/> cannot be written, as the end of a sentence that names the step, or
    /// null when it can. Such a step is written so that it fails until someone fills it in.
    /// </summary>
    string? Gap(PipelineStep step);

    /// <summary>The pipeline file.</summary>
    string Write();
}
