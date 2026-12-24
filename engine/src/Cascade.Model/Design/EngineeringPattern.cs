using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>An engineering pattern a design can opt into.</summary>
public enum EngineeringPattern
{
    /// <summary>Retries failed operations with backoff.</summary>
    [JsonStringEnumMemberName("retry")]
    Retry,

    /// <summary>Bounds how long a call may take.</summary>
    [JsonStringEnumMemberName("timeout")]
    Timeout,

    /// <summary>Stops calling a failing dependency for a while.</summary>
    [JsonStringEnumMemberName("circuit-breaker")]
    CircuitBreaker,

    /// <summary>Isolates resources so one failure cannot exhaust them all.</summary>
    [JsonStringEnumMemberName("bulkhead")]
    Bulkhead,

    /// <summary>Limits how many requests are accepted.</summary>
    [JsonStringEnumMemberName("rate-limiting")]
    RateLimiting,

    /// <summary>Reads through a cache that the application fills on a miss.</summary>
    [JsonStringEnumMemberName("cache-aside")]
    CacheAside,

    /// <summary>Stores outgoing messages in the same transaction as the data change.</summary>
    [JsonStringEnumMemberName("transactional-outbox")]
    TransactionalOutbox,

    /// <summary>Skips messages that were already processed.</summary>
    [JsonStringEnumMemberName("idempotent-consumer")]
    IdempotentConsumer,

    /// <summary>Moves messages that repeatedly fail aside for inspection.</summary>
    [JsonStringEnumMemberName("dead-letter-queue")]
    DeadLetterQueue,

    /// <summary>Coordinates a multi-step transaction with compensating actions.</summary>
    [JsonStringEnumMemberName("saga")]
    Saga,

    /// <summary>Separates the write model from read models.</summary>
    [JsonStringEnumMemberName("cqrs")]
    Cqrs,

    /// <summary>Stores state as a sequence of events.</summary>
    [JsonStringEnumMemberName("event-sourcing")]
    EventSourcing,

    /// <summary>Checks what goes into and comes out of a model, and blocks or changes what is not allowed.</summary>
    [JsonStringEnumMemberName("guardrails")]
    Guardrails,

    /// <summary>Waits for a person to approve an action before an agent performs it.</summary>
    [JsonStringEnumMemberName("human-approval")]
    HumanApproval,

    /// <summary>Gives an agent only the tools and permissions its task needs.</summary>
    [JsonStringEnumMemberName("least-privilege-tools")]
    LeastPrivilegeTools,

    /// <summary>Uses another model or a simpler answer when a model fails or is unavailable.</summary>
    [JsonStringEnumMemberName("model-fallback")]
    ModelFallback,

    /// <summary>Limits how many model tokens a caller or task may use.</summary>
    [JsonStringEnumMemberName("token-budget")]
    TokenBudget,

    /// <summary>Checks model output against a kept set of cases before a change is released.</summary>
    [JsonStringEnumMemberName("evaluation-suite")]
    EvaluationSuite,

    /// <summary>Finds relevant content first and gives it to the model with the question.</summary>
    [JsonStringEnumMemberName("retrieval-augmented-generation")]
    RetrievalAugmentedGeneration,
}
