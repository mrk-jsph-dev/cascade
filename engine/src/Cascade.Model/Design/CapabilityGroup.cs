using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>A group of technology capabilities a selection belongs to.</summary>
public enum CapabilityGroup
{
    /// <summary>Programming language and application framework.</summary>
    [JsonStringEnumMemberName("language-framework")]
    LanguageFramework,

    /// <summary>Synchronous API style and protocol.</summary>
    [JsonStringEnumMemberName("api-communication")]
    ApiCommunication,

    /// <summary>Asynchronous messaging technology.</summary>
    [JsonStringEnumMemberName("async-messaging")]
    AsyncMessaging,

    /// <summary>Primary data store.</summary>
    [JsonStringEnumMemberName("database")]
    Database,

    /// <summary>Cache technology.</summary>
    [JsonStringEnumMemberName("cache")]
    Cache,

    /// <summary>Object or file storage.</summary>
    [JsonStringEnumMemberName("storage")]
    Storage,

    /// <summary>Search engine.</summary>
    [JsonStringEnumMemberName("search")]
    Search,

    /// <summary>Hosting or compute platform.</summary>
    [JsonStringEnumMemberName("hosting")]
    Hosting,

    /// <summary>Data access library.</summary>
    [JsonStringEnumMemberName("data-access")]
    DataAccess,

    /// <summary>Input validation library.</summary>
    [JsonStringEnumMemberName("validation")]
    Validation,

    /// <summary>Authentication and authorization.</summary>
    [JsonStringEnumMemberName("authentication")]
    Authentication,

    /// <summary>Resilience library.</summary>
    [JsonStringEnumMemberName("resilience")]
    Resilience,

    /// <summary>Logging, metrics and tracing.</summary>
    [JsonStringEnumMemberName("observability")]
    Observability,

    /// <summary>Testing frameworks and tools.</summary>
    [JsonStringEnumMemberName("testing")]
    Testing,

    /// <summary>API description and documentation.</summary>
    [JsonStringEnumMemberName("api-documentation")]
    ApiDocumentation,

    /// <summary>AI model service.</summary>
    [JsonStringEnumMemberName("ai-model")]
    AiModel,
}
