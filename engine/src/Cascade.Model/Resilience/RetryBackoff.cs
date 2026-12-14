using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>How the delay between retry attempts grows.</summary>
public enum RetryBackoff
{
    /// <summary>Every attempt waits the initial delay.</summary>
    [JsonStringEnumMemberName("fixed")]
    Fixed,

    /// <summary>The delay doubles after each attempt, up to the maximum.</summary>
    [JsonStringEnumMemberName("exponential")]
    Exponential,
}
