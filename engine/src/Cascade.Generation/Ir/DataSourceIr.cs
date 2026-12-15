namespace Cascade.Generation.Ir;

/// <summary>One database a project connects to: its DbContext or Dapper wrapper and tables.</summary>
internal sealed record DataSourceIr
{
    /// <summary>Class name: OrdersDbContext (EF Core) or OrdersDatabase (Dapper).</summary>
    public required string ClassName { get; init; }

    /// <summary>PascalCase database name, for example Orders; prefixes the outbox store.</summary>
    public required string Name { get; init; }

    /// <summary>camelCase variable name.</summary>
    public required string Variable { get; init; }

    /// <summary>Key under ConnectionStrings, for example OrdersDb.</summary>
    public required string ConnectionName { get; init; }

    public required DatabaseIr Database { get; init; }

    /// <summary>Schema owned by the project, so services sharing a database server never share tables.</summary>
    public required string Schema { get; init; }

    public required bool HasOutbox { get; init; }
    public required bool HasInbox { get; init; }
    public required TableNamesIr Tables { get; init; }
}
