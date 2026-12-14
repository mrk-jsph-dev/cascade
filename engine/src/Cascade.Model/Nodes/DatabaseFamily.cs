using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Relational database family.</summary>
public enum DatabaseFamily
{
    /// <summary>PostgreSQL.</summary>
    [JsonStringEnumMemberName("postgresql")]
    PostgreSql,

    /// <summary>Microsoft SQL Server.</summary>
    [JsonStringEnumMemberName("sqlserver")]
    SqlServer,
}
