<script setup lang="ts">
// Terms in alphabetical order. Each definition uses plain language first; the technical term is
// the entry itself, so readers can match it to labels in the studio.
const TERMS: ReadonlyArray<{ term: string, definition: string }> = [
  { term: 'Backoff', definition: 'The wait between retries. Exponential backoff doubles the wait after each failed attempt, up to a maximum.' },
  { term: 'Broker (message broker)', definition: 'A component that holds messages so that the services sending them and the services processing them can work independently and at different speeds.' },
  { term: 'Cache', definition: 'Fast, temporary storage for data that is expensive to fetch. A hit finds the data; a miss has to fetch it from the original source.' },
  { term: 'Channel', definition: 'A named queue or topic on a broker.' },
  { term: 'Circuit breaker', definition: 'A guard on outgoing calls. When too many recent calls have failed it "opens" and refuses calls immediately for a while, instead of letting every caller wait for a struggling component.' },
  { term: 'Component', definition: 'One box on the canvas: a gateway, service, worker, broker, database, cache, traffic source or external API, which the simulation models, or a described component.' },
  { term: 'Connection', definition: 'A line between two components, describing how they interact: an HTTP call, publishing or consuming messages, storing data, or caching. A connection to or from a described component records, in your words, what it is used for.' },
  { term: 'Contract', definition: 'The shape of a request, response or message: its fields and their types.' },
  { term: 'Dead-letter queue', definition: 'Where a message goes after it has failed on every allowed delivery, so it can be inspected instead of retried forever.' },
  { term: 'Described component', definition: 'A component the plan records but the simulation does not model: a web app, mobile app, function, identity provider, object storage, CDN, AI component (model provider, model gateway, vector index, AI agent or tool server) or custom component. Its card\'s tooltip and Details say it is not simulated.' },
  { term: 'Design review', definition: 'The panel that lists the design\'s errors, warnings and open decisions. Errors in the design itself must be fixed before a plan package can be generated.' },
  { term: 'Discrete-event simulation', definition: 'A simulation that jumps from one event to the next (a request arrives, a call finishes) instead of advancing a clock in small steps.' },
  { term: 'Draft connection', definition: 'A connection between two components whose meaning is not chosen yet. It is not a typed connection, and a plan package from a design with drafts is marked as a draft.' },
  { term: 'Fault', definition: 'A failure you inject into a scenario on purpose, such as a crash, added latency, errors or a lost connection, for a set period.' },
  { term: 'Gateway', definition: 'The entry point that receives outside requests and routes them to services. It can limit how many requests it accepts per second.' },
  { term: 'Idempotent consumer (inbox)', definition: 'A message handler that records which messages it has processed, so a message delivered twice is processed only once.' },
  { term: 'Latency', definition: 'How long something takes, such as a database read or a call to another service.' },
  { term: 'Operation', definition: 'Something a component does, triggered by an HTTP request or a message, made of steps such as calling another service, querying a database or publishing a message.' },
  { term: 'Percentile (p50, p99)', definition: 'p50 is the median: half of the requests were faster. p99 means 99 out of 100 requests were faster; it shows the slow tail that averages hide.' },
  { term: 'Plan package', definition: 'The ZIP that Generate plan downloads: Markdown documents, a JSON copy of the design and, for each architecture page that is not empty, an SVG diagram with a Mermaid text version, for a coding agent to plan from. It does not contain business requirements.' },
  { term: 'Practice score', definition: 'How many of the recommended-practice checks that apply to the design it passes, shown as passed out of applicable.' },
  { term: 'Queue', definition: 'A channel that delivers each message to exactly one of its consumers, so several workers can share the load.' },
  { term: 'Rate limit', definition: 'A cap on how many requests are accepted per second; requests above it are refused.' },
  { term: 'Reference files', definition: 'The optional Bicep template and GitHub Actions workflow a plan package can include when the deployment and pipeline design allows it. They are examples to adapt; Cascade does not deploy or run them.' },
  { term: 'Replay', definition: 'Running a saved simulation again with the same document and seed. It produces exactly the same events.' },
  { term: 'Replica', definition: 'One running copy of a service or worker. More replicas handle more load in parallel.' },
  { term: 'Retry', definition: 'Trying a failed call again, usually after a wait (backoff).' },
  { term: 'Scenario', definition: 'A named simulation setup: how long it runs, its seed, the traffic it sends and the faults it injects.' },
  { term: 'Seed', definition: 'The number that determines every random choice in a run. The same seed gives the same run.' },
  { term: 'Timeout', definition: 'How long a caller waits for an answer before giving up on an attempt.' },
  { term: 'Topic', definition: 'A channel that delivers a copy of each message to every subscriber.' },
  { term: 'Traffic source', definition: 'A simulation-only component that sends requests into the design.' },
  { term: 'Transactional outbox', definition: 'Saving an outgoing message in the same database transaction as the data change, and sending it afterwards, so a change is never saved without its message or the other way round.' },
  { term: 'Validation issue', definition: 'A finding about the design. Errors must be fixed before the affected step can run; warnings and information point out risks and recommendations.' },
  { term: 'Virtual time', definition: 'The simulation\'s own clock. It is independent of real time: a run takes as long as its events take to process, not the duration the scenario covers, and pausing freezes it.' },
  { term: 'Worker', definition: 'A component that processes messages in the background rather than answering requests.' },
]
</script>

<template>
  <DocsArticle path="/docs/glossary">
    <dl>
      <template
        v-for="entry in TERMS"
        :key="entry.term"
      >
        <dt>{{ entry.term }}</dt>
        <dd>{{ entry.definition }}</dd>
      </template>
    </dl>
  </DocsArticle>
</template>
