<script setup lang="ts">
// Failure reasons come from the table the event log and the run summary use, so the three agree.
import { FAILURE_REASONS } from '~/simulation/eventCatalog'

const REASONS = Object.values(FAILURE_REASONS)
</script>

<template>
  <DocsArticle path="/docs/simulation-model">
    <p>
      Only an architecture can be simulated, not a cloud or a pipeline. A simulation in Cascade is a discrete-event model: the engine keeps a list of things that will
      happen (a request arrives, a database answers, a timeout fires) and processes them in time
      order. Results follow from the numbers in your design and scenario. They show how the parts
      interact, not how fast real software would run.
    </p>

    <h2>Time and repeatability</h2>
    <ul>
      <li>
        Time is virtual and counted in whole microseconds. A 60-second scenario does not take 60
        seconds to run, and pausing playback freezes the virtual clock.
      </li>
      <li>
        All randomness comes from the scenario's seed. The same document, scenario, seed and engine
        version produce exactly the same events in every supported browser, which is what makes
        replaying a saved run possible.
      </li>
      <li>
        A run stops at the scenario's duration (1 second to 60 minutes) or when it reaches its event
        budget, whichever comes first. The default budget is 2 million events.
      </li>
    </ul>

    <h2>Latencies</h2>
    <p>
      Each latency is a distribution that the engine samples for every request: a fixed value, a
      uniform range, or a log-normal distribution described by its median (p50) and 99th
      percentile (p99). Log-normal latencies have the long tail typical of real services.
    </p>

    <h2>Traffic</h2>
    <p>
      Traffic sources send requests to a gateway or service with one of five patterns: constant
      (evenly spaced), ramp (linear change over the scenario), step (a sudden change at a set time),
      burst (a higher rate at the start of every period) or Poisson (random, exponentially distributed
      gaps around a mean rate).
    </p>

    <h2>Components</h2>
    <dl>
      <dt>Services and workers</dt>
      <dd>
        Each replica has a fixed number of concurrent workers and a bounded waiting queue. Requests
        are spread across replicas in turn. A worker stays busy for the whole request, including
        downstream calls, retries and the waits between them. When every worker is busy and the
        queue is full, the request is refused with the equivalent of HTTP 503. Workers that consume
        messages take as many messages from the broker as they have free workers.
      </dd>
      <dt>Gateways</dt>
      <dd>
        Route requests to operations. An optional rate limit is a token bucket: it admits the
        configured permits per second on average, plus a burst after an idle period, and refuses the
        rest with the equivalent of HTTP 429. Gateways do not retry.
      </dd>
      <dt>Message brokers</dt>
      <dd>
        A queue delivers each message to one of its consumers; a topic delivers a copy to every
        subscribed connection. A message whose processing fails goes back to the end of the queue,
        and after the channel's maximum number of deliveries it moves to the dead-letter queue, or is
        dropped if the channel has none. A full channel either rejects new messages or drops the
        oldest one, as configured.
      </dd>
      <dt>Databases</dt>
      <dd>
        Reads and writes have separate latencies. Each component that uses a database has its own
        connection pool, sized as the pool size times that component's replicas; requests wait for a
        free connection.
      </dd>
      <dt>Caches</dt>
      <dd>
        A lookup hits with the cache's configured hit probability. A hit skips the operation's steps
        up to and including the next write to the same cache. A cache that cannot be reached is
        treated as a miss.
      </dd>
      <dt>External APIs</dt>
      <dd>Answer with their configured latency and error probability.</dd>
    </dl>

    <h2>Resilience policies</h2>
    <ul>
      <li>
        <strong>Timeouts</strong> apply per attempt. Gateways and traffic sources use the
        connection's timeout, or 30 seconds when none is set.
      </li>
      <li>
        <strong>Retries</strong> apply to HTTP calls made by services and workers. They are not
        attempted after a circuit breaker refuses the call or after a missing route. Exponential
        backoff doubles from the initial delay up to the maximum; jitter randomizes half of each
        delay.
      </li>
      <li>
        <strong>Circuit breakers</strong> open when the failure ratio over a rolling window reaches the
        threshold and at least the minimum number of calls was made. After the break duration one trial call is let through;
        its result closes the breaker or opens it again.
      </li>
      <li>
        <strong>Transactional outbox:</strong> a message is stored together with the operation's
        database write, and a dispatcher publishes stored messages every 200 milliseconds. A failed
        publish stays in the outbox and is tried again.
      </li>
      <li>
        <strong>Inbox (idempotent consumer):</strong> a message counts as processed once its handler
        completes. Without an inbox, a redelivered message that was already processed is processed
        again and counted as a duplicate.
      </li>
    </ul>

    <h2>Faults</h2>
    <dl>
      <dt>Crash</dt>
      <dd>
        The component stops. Its in-progress HTTP work is abandoned (callers wait until they time
        out), messages it was processing return to the broker, and requests waiting in its queue are
        lost.
      </dd>
      <dt>Latency</dt>
      <dd>Adds a fixed delay to a component or connection.</dd>
      <dt>Error rate</dt>
      <dd>Makes a component or connection fail with the given probability.</dd>
      <dt>Partition</dt>
      <dd>Every request or message over the connection is lost.</dd>
      <dt>Broker delay</dt>
      <dd>Adds a fixed delay to every delivery from the broker.</dd>
      <dt>Database slowdown</dt>
      <dd>Multiplies the database's read and write latency.</dd>
    </dl>
    <p>
      Overlapping faults combine: added latencies add up, error rates take the highest value, and
      slowdown factors multiply.
    </p>

    <h2>Failure reasons</h2>
    <p>
      Every failed request, call or message in the event log and the run summary carries one of these
      reasons.
    </p>
    <dl>
      <template
        v-for="reason in REASONS"
        :key="reason.label"
      >
        <dt>{{ reason.label }}</dt>
        <dd>{{ reason.description }}</dd>
      </template>
    </dl>

    <h2>What the model leaves out</h2>
    <ul>
      <li>
        Web and mobile apps, functions, identity providers, object storage, CDNs, AI components
        (model providers and gateways, vector indexes, agents and tool servers) and custom
        components are described in the plan but not simulated, and neither are their connections.
        Cascade has no figures for an AI component's latency, cost or answer quality.
        Traffic sources stand in for the clients that send requests.
      </li>
      <li>CPU, memory, garbage collection and network bandwidth are not modelled.</li>
      <li>Replicas do not scale automatically during a run.</li>
      <li>Message ordering keys do not affect delivery order in the simulation.</li>
      <li>
        Metrics are collected per simulated second. Percentiles are computed from histograms with
        an error of at most 6.25%.
      </li>
    </ul>
  </DocsArticle>
</template>
