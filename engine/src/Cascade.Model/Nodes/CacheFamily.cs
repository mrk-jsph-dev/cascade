using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Cache protocol family.</summary>
public enum CacheFamily
{
    /// <summary>Any server that speaks the Redis protocol.</summary>
    [JsonStringEnumMemberName("redis-compatible")]
    RedisCompatible,
}
