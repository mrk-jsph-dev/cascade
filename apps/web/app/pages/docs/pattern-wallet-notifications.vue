<template>
  <DocsArticle path="/docs/pattern-wallet-notifications">
    <p>
      This template holds two whole designs. The Digital Wallet moves money between accounts. The
      Notification Hub sends messages by email and SMS. Each one is shown as a single card, and one
      arrow joins them: when a transfer is complete, the wallet asks the hub to tell the customer.
    </p>

    <h2>Open and close a design</h2>
    <p>
      Double-click a card, or select it and press <kbd>Enter</kbd>, to see the parts inside. Press
      <kbd>Shift</kbd> + <kbd>G</kbd> to close it again. The arrow stays attached to the right part
      either way. The plan always describes both designs in full.
    </p>

    <h2>Follow a transfer</h2>
    <ol>
      <li>Wallet Gateway sends the request to Wallet Service, which asks Fraud Screening for a decision.</li>
      <li>Wallet Service writes the ledger and the outgoing event together.</li>
      <li>Transfer Broker gives the event to Statement Worker, which adds a statement line, and to Transfer Notifier.</li>
      <li>Transfer Notifier asks the Notification Hub for a message, through Notification Gateway.</li>
      <li>Notification API stores the request and queues it, and answers without waiting for delivery.</li>
      <li>Delivery Worker calls the email or SMS provider and records the result.</li>
    </ol>

    <h2>Why it is built this way</h2>
    <ul>
      <li>
        <strong>An event joins the two designs.</strong> The wallet does not call the hub during a
        transfer, so a transfer does not wait for a message. Microsoft describes senders that
        publish events without knowing which consumers receive them (<a
          href="https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber"
          rel="noopener"
        >Publisher-Subscriber pattern</a>).
      </li>
      <li>
        <strong>The same event can arrive twice.</strong> The same page says at-least-once delivery
        can result in duplicates. Transfer Notifier therefore sends a key with each request, and the
        hub answers a repeated key with the first result. Stripe's API works with such keys (<a
          href="https://docs.stripe.com/api/idempotent_requests"
          rel="noopener"
        >idempotent requests</a>). Using the transfer's id as the key is this template's choice.
      </li>
      <li>
        <strong>The ledger and its event are written together.</strong> The outbox prevents a ledger
        entry without an event, if the process stops between the two.
      </li>
      <li>
        <strong>No transfer without a screening decision.</strong> A timeout or an error counts as a
        denied transfer, so transfers stop while Fraud Screening is down.
      </li>
      <li>
        <strong>Messages that keep failing are set aside.</strong> After eight deliveries a message
        goes to the dead-letter queue. Watch that queue: a message there reached nobody.
      </li>
    </ul>

    <h2>What to decide</h2>
    <ul>
      <li>Which person belongs to an account, and whether they want email or SMS. The plan lists this as open.</li>
      <li>How Transfer Notifier gets the token that Notification Gateway checks.</li>
      <li>How debits and credits are kept in balance, and how often the ledger is reconciled.</li>
      <li>How long a message is still worth sending, and who sends the failed ones again.</li>
      <li>How the two databases of the hub stay in step: the worker records results in one, and the API answers status requests from the other.</li>
    </ul>
    <p>
      The example does not cover regulatory checks, settlement between banks, real money movement or
      consent to receive messages.
    </p>
  </DocsArticle>
</template>
