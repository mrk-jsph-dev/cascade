using Cascade.Generation.Adapters;
using Cascade.Generation.Ir;
using Scriban.Runtime;

namespace Cascade.Generation.Dotnet;

/// <summary>
/// The initial EF Core migration of a DbContext: the migration, its designer file and the model
/// snapshot, in the shape <c>dotnet ef migrations add</c> writes for EF Core 10. The generated-project
/// CI runs <c>dotnet ef migrations has-pending-model-changes</c>, which fails if the snapshot and the
/// DbContext ever disagree.
/// </summary>
internal static class EfMigrations
{
    /// <summary>EF Core version recorded as the ProductVersion annotation; matches the catalog's EF Core packages.</summary>
    private const string ProductVersionPackage = "Microsoft.EntityFrameworkCore.Design";

    private static readonly string[] NpgsqlMetadata = ["Npgsql.EntityFrameworkCore.PostgreSQL.Metadata"];
    private static readonly string[] RelationalMetadata = ["Microsoft.EntityFrameworkCore.Metadata"];

    public static void Emit(RenderContext context, ProjectIr project, DataSourceIr source, ScriptObject sourceRoot, string dir)
    {
        bool postgres = source.Database.IsPostgres;
        string version = context.Solution.Packages.First(p => p.Id == ProductVersionPackage).Version;

        // Migration ids sort chronologically; the catalog snapshot date keeps this one deterministic
        // and earlier than any migration added later with dotnet ef.
        string migrationId = $"{context.Solution.AdvisorySnapshotDate.Replace("-", string.Empty, StringComparison.Ordinal)}000000_InitialCreate";
        sourceRoot["ef"] = new ScriptObject
        {
            ["product_version"] = version,
            ["migration_id"] = migrationId,
            ["max_identifier"] = postgres ? 63 : 128,
            ["guid"] = postgres ? "uuid" : "uniqueidentifier",
            ["text"] = postgres ? "text" : "nvarchar(max)",
            ["time"] = postgres ? "timestamp with time zone" : "datetimeoffset",
            ["varchar100"] = postgres ? "character varying(100)" : "nvarchar(100)",
            ["varchar200"] = postgres ? "character varying(200)" : "nvarchar(200)",
            ["varchar255"] = postgres ? "character varying(255)" : "nvarchar(255)",
            ["use_identity_columns"] = postgres ? "NpgsqlModelBuilderExtensions.UseIdentityByDefaultColumns" : "SqlServerModelBuilderExtensions.UseIdentityColumns",
            ["use_identity_column"] = postgres ? "NpgsqlPropertyBuilderExtensions.UseIdentityByDefaultColumn" : "SqlServerPropertyBuilderExtensions.UseIdentityColumn",
            ["identity_annotation"] = postgres
                ? ".Annotation(\"Npgsql:ValueGenerationStrategy\", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn)"
                : ".Annotation(\"SqlServer:Identity\", \"1, 1\")",
            ["migration_usings"] = ScriptModel.Array(postgres ? NpgsqlMetadata : []),
            ["model_usings"] = ScriptModel.Array(postgres ? NpgsqlMetadata : RelationalMetadata),
        };
        sourceRoot["model_body"] = context.RenderText("data/efcore/ModelBody.sbn", sourceRoot);

        string folder = $"{dir}/Migrations/{source.Name}";
        string[] nodes = [project.NodeId, source.Database.NodeId];
        context.Render("data/efcore/Migration.cs.sbn", $"{folder}/{migrationId}.cs", sourceRoot, nodes);
        context.Render("data/efcore/MigrationDesigner.cs.sbn", $"{folder}/{migrationId}.Designer.cs", sourceRoot, nodes);
        context.Render("data/efcore/Snapshot.cs.sbn", $"{folder}/{source.ClassName}ModelSnapshot.cs", sourceRoot, nodes);
    }
}
