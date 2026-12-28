using Cascade.Planning.Package;

namespace Cascade.Planning.References;

/// <summary>The rendered Terraform files and what the README says about them.</summary>
/// <param name="Files">The files, in reading order.</param>
/// <param name="Variables">Their input variables, in file order.</param>
/// <param name="Notes">What to know or set up before using them, one sentence or more each.</param>
/// <param name="LeftOut">What the design has and the files do not, one entry each.</param>
/// <param name="StateExample">A backend block that keeps the state in the cloud, as Terraform source.</param>
/// <param name="StateStore">Where that backend keeps it.</param>
internal sealed record TerraformFiles(
    IReadOnlyList<PlanFile> Files,
    IReadOnlyList<TerraformVariable> Variables,
    IReadOnlyList<string> Notes,
    IReadOnlyList<string> LeftOut,
    string StateExample,
    string StateStore);
