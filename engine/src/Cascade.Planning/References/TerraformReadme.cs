using M = Cascade.Planning.Package.MarkdownText;

namespace Cascade.Planning.References;

/// <summary>The part of the reference README that explains the Terraform files.</summary>
internal static class TerraformReadme
{
    /// <summary>How to set up, preview and keep the state of the files, and what they leave out.</summary>
    /// <param name="md">The README.</param>
    /// <param name="files">The rendered files.</param>
    /// <param name="bicep">Whether the package also has the Bicep template.</param>
    /// <param name="workflow">Whether the package also has the workflow.</param>
    public static void Write(M md, TerraformFiles files, bool bicep, bool workflow)
    {
        TerraformVariable[] secrets = [.. files.Variables.Where(v => v.Secret)];
        md.Heading(2, "Using the Terraform files")
            .Paragraph($"The commands below work the same with OpenTofu: write {M.Id("tofu")} instead of {M.Id("terraform")}. Both need version {QualifiedTerraform.MinimumVersion} or later.")
            .Bullet($"Copy {M.Id("terraform.tfvars.example")} to {M.Id("terraform.tfvars")} and replace every {M.Id("null")}. The design does not give these values.");
        if (secrets.Length > 0)
        {
            md.Bullet($"Set each password as an environment variable: {string.Join(", ", secrets.Select(s => M.Id(s.EnvironmentVariable)))}. They are not written to the plan or the state file.");
        }

        md.Bullet($"Run {M.Id("terraform init")} and commit the {M.Id(".terraform.lock.hcl")} file it writes, so everyone uses the same provider version.")
            .Bullet($"Run {M.Id("terraform plan")} with your own cloud sign-in and read what it would create. Nothing changes until you run {M.Id("terraform apply")}.")
            .Bullet($"Keep the state file private: it describes every resource, and can hold keys the cloud returns. Keep {M.Id("terraform.tfstate")} and {M.Id("terraform.tfvars")} out of the repository.");
        if (bicep)
        {
            md.Bullet("Use either these files or the Bicep template, not both. They describe the same resources.");
        }

        if (workflow)
        {
            md.Bullet("The workflow does not run Terraform.");
        }

        md.Line().Paragraph($"By default the state is a file on your computer. To share it, keep it in {files.StateStore} that you create first, with a block like this in {M.Id("terraform.tf")}:")
            .Line("```hcl").Line(files.StateExample).Line("```").Line();
        if (files.Notes.Count > 0)
        {
            md.Heading(3, "Before the first run");
            foreach (string note in files.Notes)
            {
                md.Bullet(note);
            }

            md.Line();
        }

        if (files.LeftOut.Count > 0)
        {
            md.Heading(3, "In the design, but not in the files").Items(files.LeftOut);
        }
    }
}
