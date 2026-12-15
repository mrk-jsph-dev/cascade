namespace Cascade.Generation.Adapters;

/// <summary>
/// Generates the code of one ecosystem from the IR. A code adapter knows nothing about where the
/// result is deployed; deployment adapters add that independently.
/// </summary>
internal interface IGeneratorAdapter
{
    /// <summary>Catalog adapter id, for example dotnet.</summary>
    string Id { get; }

    /// <summary>Renders the adapter's files into the context.</summary>
    void Emit(RenderContext context);
}
