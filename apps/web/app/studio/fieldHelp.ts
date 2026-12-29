// Plain-language help for component settings, shown by the info button next to a field and read
// out with the control. Keyed by the setting's path in the document (kind-specific where the same
// path means different things). Kept as static text so it can be reviewed in one place.

export const FIELD_HELP = {
  'gateway.permitsPerSecond': 'How many requests the gateway lets through each second. It refuses the rest.',
  'gateway.burst': 'How many requests above the limit are let through at once before the gateway starts to refuse.',
  'broker.ordering': 'Whether messages with the same key must be handled in the order they were sent.',
  'database.family': 'Which database product this component is: PostgreSQL or SQL Server.',
  'spec.ttlMs': 'How long a cached entry is kept before it must be fetched again. Longer keeps data out of date for longer.',
  'spec.baseUrlEnvVar': 'Name of the setting that holds the API\'s address. The plan package records it for the implementation.',
  'channel.type': 'A queue gives each message to one consumer, so consumers share the work; a topic gives every subscriber its own copy.',
  'channel.capacity': 'How many messages the channel holds while they wait for a consumer.',
  'channel.overflow': 'What happens when the channel is full: turn new messages away, or discard the oldest to make room.',
  'channel.maxDeliveries': 'How many times a message that keeps failing is delivered before it is moved to the dead-letter queue or dropped.',
  'channel.deadLetter': 'Keeps messages that failed every delivery so they can be inspected, instead of dropping them.',
} as const
