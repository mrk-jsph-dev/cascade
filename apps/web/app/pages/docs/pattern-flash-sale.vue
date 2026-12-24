<template>
  <DocsArticle path="/docs/pattern-flash-sale">
    <p>
      This design puts a rate-limited gateway in front of checkout, runs the modeled inventory
      reservation path synchronously,
      then sends accepted reservations to a queue for fulfilment. It illustrates the tradeoff
      between giving the caller an immediate stock decision and keeping downstream work off the
      request path.
      The web storefront and the CDN that serves its pages are described in the design but not
      simulated; in the Simulation Lab the buyers traffic source stands in for the storefront.
    </p>

    <h2>Follow a checkout</h2>
    <ol>
      <li>The gateway admits requests through a token-bucket limit.</li>
      <li>Checkout calls Inventory Service. A cache hit takes the modeled fast path and skips the database write; a miss takes the database write path and then updates the cache.</li>
      <li>Checkout writes the order and publishes the reservation event through an outbox.</li>
      <li>The broker queues the event for Fulfillment Worker, which records fulfilment work.</li>
    </ol>

    <h2>Control the burst</h2>
    <p>
      The example gateway is configured for 2,000 permits per second with a burst of 500. Checkout
      has four replicas and bounded concurrency. These are starting values for exploration, not
      capacity recommendations. A filled gateway limit rejects requests, while full service queues
      can reject work deeper in the path.
    </p>

    <h2>Cache and database behavior</h2>
    <p>
      Inventory checks the stock cache first. A cache hit skips the modeled database write and cache
      update; a miss takes the modeled database write path and then updates the cache. This example
      illustrates request flow and does not implement stock accounting or prevent overselling.
      Compare metrics for the Sale opens and Inventory database slowdown scenarios. Watch request
      refusals, queue depth, timeouts, retries, and circuit-breaker openings; these seeded scenarios
      may show zero failures or breaker openings.
    </p>

    <h2>What to adapt</h2>
    <ul>
      <li>Choose whether the caller should wait for stock reservation or receive an accepted response first.</li>
      <li>Define reservation expiry and how abandoned or duplicate reservations are released.</li>
      <li>Tune limits and queue capacities from measured service objectives and load tests.</li>
    </ul>
    <p>
      The deterministic simulation helps compare modeled failure behavior. It does not measure
      production throughput or predict real capacity.
    </p>
  </DocsArticle>
</template>
