<template>
  <DocsArticle path="/docs/pattern-ecommerce">
    <p>
      This example separates order intake from payment and stock work. Placing an order writes the
      order and publishes an event through a transactional outbox. Payment and inventory consume
      the event independently, so either path can make progress without holding the checkout
      request open.
      The web storefront and mobile app that shoppers use are described in the design but not
      simulated; in the Simulation Lab the Shoppers traffic source stands in for them.
    </p>

    <h2>Follow an order</h2>
    <ol>
      <li>The gateway sends the request to Order Service.</li>
      <li>Order Service stores the order and its outgoing event together.</li>
      <li>The broker delivers the order event to Payment Service and Inventory Service.</li>
      <li>Payment Service calls the payment provider, records the result, and publishes a completion event.</li>
      <li>Inventory Service reserves stock and records the reservation.</li>
    </ol>

    <h2>Why the outbox is here</h2>
    <p>
      A database write followed by a separate broker publish can leave an order saved without an
      event if the process stops between those actions. The outbox records both in one database
      transaction; a dispatcher publishes the event later. Consumers still need to tolerate
      redelivery, since delivery is at least once.
    </p>

    <h2>Read and failure paths</h2>
    <p>
      Order reads use a cache before querying the database. Payment-provider failures exercise the
      retry and circuit-breaker settings on the payment call. In the Simulation Lab, compare the
      steady-load scenario with Payment provider outage and inspect how failures propagate through
      the event-driven paths.
    </p>

    <h2>What to adapt</h2>
    <ul>
      <li>Decide when an order is considered accepted, paid, reserved, or cancelled.</li>
      <li>Define compensation and customer-visible status for partial payment or stock failure.</li>
      <li>Choose idempotency keys and business rules for repeated provider callbacks.</li>
    </ul>
    <p>
      These examples model component interactions. They do not define the business logic, which
      the coding agent implements from your business requirements.
    </p>
  </DocsArticle>
</template>
