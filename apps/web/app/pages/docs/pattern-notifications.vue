<template>
  <DocsArticle path="/docs/pattern-notifications">
    <p>
      The API records a notification request and publishes an event through a transactional
      outbox. A delivery worker consumes the event, calls the configured email and SMS providers,
      and records delivery work. The broker separates fast request acceptance from slower provider
      calls. The configured channel route can dead-letter a message after eight deliveries.
      The identity provider that the gateway uses to validate calling applications' tokens is
      described in the design but not simulated.
    </p>

    <h2>Follow a notification</h2>
    <ol>
      <li>The gateway routes the request to Notification API.</li>
      <li>The API stores the request and its outgoing event together.</li>
      <li>The broker queues the event for Delivery Worker.</li>
      <li>The worker calls the email and SMS providers and records the result.</li>
      <li>Messages that keep failing are moved to the channel's dead-letter queue after the configured delivery limit.</li>
    </ol>

    <h2>Make failure visible</h2>
    <p>
      The SMS provider trouble scenario injects provider errors and broker delay. In the Simulation
      Lab, inspect retry attempts, request latency, queue depth, and dead-letter counts; this seeded
      run may show zero dead-lettered messages. In Events, compare the Enqueued and Consumed
      timestamps for the same message to see elapsed queue and delivery time, which also depends on
      consumer availability. The example demonstrates modeled retries and dead-letter handling, but does not define user consent,
      provider-specific rate limits, or delivery receipts.
    </p>

    <h2>Provider configuration</h2>
    <p>
      The email and SMS providers are external APIs in the example; their simulated latencies and
      error rates are inputs you can change. An implementation needs real provider integrations,
      with credentials and endpoints kept outside source control.
    </p>

    <h2>What to adapt</h2>
    <ul>
      <li>Choose whether email and SMS are both required or can succeed independently.</li>
      <li>Define retry eligibility, backoff, delivery expiry, and dead-letter replay procedures.</li>
      <li>
        Store provider responses and expose a truthful status to callers. In this example the worker
        records results in Delivery DB, but the API answers status requests from Notifications DB, so
        decide how a result reaches the API.
      </li>
    </ul>
  </DocsArticle>
</template>
