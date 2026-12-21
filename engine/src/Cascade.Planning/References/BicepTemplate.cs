namespace Cascade.Planning.References;

/// <summary>The rendered reference template, its parameters file and the parameters both use.</summary>
internal sealed record BicepTemplate(string Main, string ParametersFile, IReadOnlyList<TemplateParameter> Parameters);
