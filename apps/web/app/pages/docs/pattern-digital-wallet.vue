<template>
  <DocsArticle path="/docs/pattern-digital-wallet">
    <p>
      A transfer first receives a synchronous fraud-screening decision. The wallet then writes the
      ledger entry and publishes a transfer-completed event through a transactional outbox.
      Statement generation consumes that event asynchronously, keeping statement work off the
      transfer request path.
      The mobile app that customers use, and the identity provider that signs them in, are described
      in the design but not simulated; in the Simulation Lab the customers traffic source stands in
      for the app.
    </p>

    <h2>Follow a transfer</h2>
    <ol>
      <li>The gateway routes a transfer request to Wallet Service.</li>
      <li>Wallet Service calls Fraud Screening and waits for its response.</li>
      <li>It writes the ledger and outgoing event together.</li>
      <li>The broker publishes the event to the statements topic.</li>
      <li>Statement Worker records a statement line in its database.</li>
    </ol>

    <h2>Keep the ledger write and event aligned</h2>
    <p>
      The outbox avoids a split outcome where the ledger commits but the broker publish is lost.
      The broker uses at-least-once delivery, so a real consumer must safely handle redelivery and
      preserve the ledger's invariants. The example does not define a complete financial ledger or
      settlement system.
    </p>

    <h2>Explore failure behavior</h2>
    <p>
      The Fraud screening crash scenario stops Fraud Screening, then adds latency to the ledger database. Observe how the
      synchronous dependency affects transfer completion, then compare it with the separate
      statement consumer path. The model does not represent regulatory checks, external settlement,
      or real money movement.
    </p>

    <h2>What to adapt</h2>
    <ul>
      <li>Define debit and credit atomicity, balance constraints, and the immutable ledger model.</li>
      <li>Specify transfer states and recovery behavior when screening is unavailable.</li>
      <li>Design idempotency and reconciliation for repeated requests and event delivery.</li>
    </ul>
  </DocsArticle>
</template>
