<script setup lang="ts">
// Terms in alphabetical order. Each definition uses plain language first; the technical term is
// the entry itself, so readers can match it to labels in the studio. The id is the
// address of the term (/docs/glossary#replica): keep it when the wording of the term changes.
const TERMS: ReadonlyArray<{ term: string, id: string, definition: string }> = [
  { term: 'Backoff', id: 'backoff', definition: 'The wait between retries. Exponential backoff doubles the wait after each failed attempt, up to a maximum.' },
  { term: 'Broker (message broker)', id: 'broker', definition: 'A component that holds messages so that the services sending them and the services processing them can work independently and at different speeds.' },
  { term: 'Cache', id: 'cache', definition: 'Fast, temporary storage for data that is expensive to fetch. A hit finds the data; a miss has to fetch it from the original source.' },
  { term: 'Change plan', id: 'change-plan', definition: 'A plan package for a design that changed after an earlier plan. It adds a list of what was added, removed and changed, and asks the coding agent to plan only that.' },
  { term: 'Channel', id: 'channel', definition: 'A named queue or topic on a broker.' },
  { term: 'Circuit breaker', id: 'circuit-breaker', definition: 'A guard on outgoing calls. When too many recent calls have failed it "opens" and refuses calls immediately for a while, instead of letting every caller wait for a struggling component.' },
  { term: 'Cloud service', id: 'cloud-service', definition: 'A service of Azure, AWS or Google Cloud from the catalog, or one named in your own words. It can run several components, or none. Cascade never signs in to a cloud or creates anything there.' },
  { term: 'Component', id: 'component', definition: 'A part of the system with a type, such as a service, a database, a web app or an AI agent. A box you draw can become one.' },
  { term: 'Connection', id: 'connection', definition: 'An arrow between two components that says how they work together: a request, a message, storing data, caching or, in your own words, what one needs the other for.' },
  { term: 'Contract', id: 'contract', definition: 'The shape of a request, response or message: its fields and their types.' },
  { term: 'Dead-letter queue', id: 'dead-letter-queue', definition: 'Where a message goes after it has failed on every allowed delivery, so it can be inspected instead of retried forever.' },
  { term: 'Design review', id: 'design-review', definition: 'The panel that lists the errors, warnings and open decisions of the project. It stays quiet until you open it. Errors must be fixed before a plan can be generated.' },
  { term: 'Draft connection', id: 'draft-connection', definition: 'A connection between two components whose meaning is not chosen yet. It is not a typed connection, and a plan package from a design with drafts is marked as a draft.' },
  { term: 'Environment', id: 'environment', definition: 'A separate place where the system runs, such as staging or production. Cloud services can differ between them, and a pipeline stage can deploy to one.' },
  { term: 'Gateway', id: 'gateway', definition: 'The entry point that receives outside requests and routes them to services. It can limit how many requests it accepts per second.' },
  { term: 'Idempotent consumer (inbox)', id: 'idempotent-consumer', definition: 'A message handler that records which messages it has processed, so a message delivered twice is processed only once.' },
  { term: 'Latency', id: 'latency', definition: 'How long something takes, such as a database read or a call to another service.' },
  { term: 'Operation', id: 'operation', definition: 'Something a component does, triggered by an HTTP request or a message, made of steps such as calling another service, querying a database or publishing a message.' },
  { term: 'Plan package', id: 'plan-package', definition: 'The ZIP that Generate plan downloads: Markdown documents, a JSON copy of the design and, for each page the plan covers, an SVG diagram with a Mermaid text version, for a coding agent to plan from. It does not contain business requirements.' },
  { term: 'Practice score', id: 'practice-score', definition: 'How many of the recommended-practice checks that apply to the design it passes, shown as passed out of applicable.' },
  { term: 'Queue', id: 'queue', definition: 'A channel that delivers each message to exactly one of its consumers, so several workers can share the load.' },
  { term: 'Rate limit', id: 'rate-limit', definition: 'A cap on how many requests are accepted per second; requests above it are refused.' },
  { term: 'Reference files', id: 'reference-files', definition: 'The optional Bicep template, Terraform files and GitHub Actions workflow a plan package can include when the cloud services and pipeline stages allow it. They are examples to adapt; Cascade does not deploy or run them.' },
  { term: 'Replica', id: 'replica', definition: 'One running copy of a service or worker. More replicas handle more load in parallel.' },
  { term: 'Requirement (quality requirement)', id: 'requirement', definition: 'What the system must do well, rather than what it does: how fast, how safe, what happens when something fails. Also called a non-functional requirement.' },
  { term: 'Retry', id: 'retry', definition: 'Trying a failed call again, usually after a wait (backoff).' },
  { term: 'Stage', id: 'stage', definition: 'A part of a pipeline: steps that run in order, such as checking out the code, building it and testing it. An arrow means that one stage waits for another; stages that do not wait for each other can run at the same time.' },
  { term: 'Step', id: 'step', definition: 'One action in a stage, such as running tests or signing in to a cloud. The workflow file includes the steps Cascade can write and stops at the others until you write them.' },
  { term: 'Terraform and OpenTofu', id: 'terraform', definition: 'Two tools that create cloud resources from the same kind of text files. Cascade can add such files to a plan package; you run them yourself.' },
  { term: 'Timeout', id: 'timeout', definition: 'How long a caller waits for an answer before giving up on an attempt.' },
  { term: 'Topic', id: 'topic', definition: 'A channel that delivers a copy of each message to every subscriber.' },
  { term: 'Transactional outbox', id: 'transactional-outbox', definition: 'Saving an outgoing message in the same database transaction as the data change, and sending it afterwards, so a change is never saved without its message or the other way round.' },
  { term: 'Trigger', id: 'trigger', definition: 'What starts a pipeline: a proposed change, an updated branch, a new tag, a schedule or a person.' },
  { term: 'Validation issue', id: 'validation-issue', definition: 'A finding about the design. Errors must be fixed before a plan can be generated; warnings and information point out risks and recommendations.' },
  { term: 'Worker', id: 'worker', definition: 'A component that processes messages in the background rather than answering requests.' },
]
</script>

<template>
  <DocsArticle path="/docs/glossary">
    <div class="glossary">
      <template
        v-for="entry in TERMS"
        :key="entry.id"
      >
        <h2
          :id="entry.id"
          class="term"
        >
          {{ entry.term }}
        </h2>
        <p class="definition">
          {{ entry.definition }}
        </p>
      </template>
    </div>
  </DocsArticle>
</template>

<style scoped>
/* A term is a heading so it can be linked to and listed, but reads as part of a compact list. The
   doubled classes outweigh the article's own heading and paragraph rules. */
.glossary {
  margin-top: 0.75rem;
}
.glossary .term {
  margin-top: 0;
  scroll-margin-top: 1.5rem;
  font-size: 16px;
  letter-spacing: normal;
  line-height: 1.7;
}
.glossary .definition {
  margin-top: 0;
  margin-bottom: 0.75rem;
}
</style>
