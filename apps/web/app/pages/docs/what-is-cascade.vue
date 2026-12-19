<template>
  <DocsArticle path="/docs/what-is-cascade">
    <p>
      Cascade helps you design how a software system should work, see how it behaves when parts of
      it fail, and generate the foundation that developers build on. It runs entirely in your
      browser and needs no account.
    </p>

    <h2>What you do with it</h2>
    <p>
      Choose <strong>Start sketching</strong> to open a blank canvas. Add a component to save the
      project locally. Use <strong>Edit details</strong> to refine a selection, or
      <strong>Check</strong> to inspect validation. The Outline view lets you select, edit, and
      connect components without dragging. On the canvas, hold Alt while moving a component to
      bypass snapping.
    </p>
    <ol>
      <li>
        <strong>Design the system.</strong> Place components (gateways, services, workers, message
        brokers, databases, caches and external APIs) on a canvas and connect them. Each connection
        has a type, such as an HTTP call or publishing to a queue, and Cascade only allows
        connections that make sense between the two components.
      </li>
      <li>
        <strong>Catch problems early.</strong> Validation checks the design as you edit it: missing
        pieces, settings that contradict each other, and patterns known to lose data or overload a
        system. Many issues come with a fix you can apply in one step.
      </li>
      <li>
        <strong>See how it behaves.</strong> Run a scenario: simulated traffic flows through the
        design while you switch components off, slow them down or make them fail. Timeouts, retries,
        circuit breakers, queues and dead-letter queues respond the way they are configured.
      </li>
      <li>
        <strong>Generate the foundation.</strong> Export a .NET solution with the projects,
        endpoints, messaging, persistence, resilience settings, containers and tests that the design
        describes. The business logic inside it is sample code that developers replace.
      </li>
    </ol>

    <h2>Who it is for</h2>
    <p>
      Engineers and architects use Cascade to design a system, test their assumptions about how it
      fails, and start the implementation from a verified project instead of an empty folder.
      Stakeholders can review the design on the canvas or in the Outline view, which lists every
      component and connection as text.
    </p>
    <p>
      <strong>Cascade does not replace engineering review.</strong> A design that passes validation
      and behaves well in simulation can still be wrong for your requirements. See
      <NuxtLink to="/docs/who-reviews-what">Who reviews what</NuxtLink>.
    </p>

    <h2>What simulated results mean</h2>
    <p>
      The simulation is a model built from the numbers you enter: latencies, error rates, capacities
      and traffic. It shows how the parts of your design interact, for example how a slow database
      fills a service's queue or when a circuit breaker opens. It does not measure how fast real
      software runs on real hardware, and the Simulation Lab labels its values as simulated.
      The same scenario and seed always produce exactly the same run, so results can be replayed and
      compared. <NuxtLink to="/docs/simulation-model">How the simulation models a system</NuxtLink>
      describes the assumptions.
    </p>

    <h2>Where your data lives</h2>
    <ul>
      <li>
        Projects are saved in this browser's storage. They leave your device only when you export
        them as a file.
      </li>
      <li>
        Simulation and code generation run on your device in WebAssembly. There is no server, no
        sign-in and no analytics, and the site's security policy blocks requests to other sites.
        After the first visit Cascade works offline: its pages are stored by the browser, and the
        engine is stored the first time you open a project.
      </li>
      <li>
        Browsers can clear stored site data, for example Safari after seven days without a visit.
        Export projects you want to keep, or back up all of them at once from
        <NuxtLink to="/app/settings">Settings</NuxtLink>, which also shows how much space each
        project uses and can clear everything Cascade stores. Cascade reminds you to back up after
        50 saves, or seven days, of changes that exist only in this browser (after 200 saves when
        the browser has granted persistent storage, which it does not clear on its own).
      </li>
    </ul>

    <h2>What Cascade does not do</h2>
    <ul>
      <li>It does not deploy anything or create cloud resources.</li>
      <li>It does not run the generated code. Generated projects are verified in Cascade's own CI.</li>
      <li>It does not write your business logic.</li>
      <li>
        It generates .NET services only in this release. See
        <NuxtLink to="/docs/supported-features">Supported and not yet available</NuxtLink>.
      </li>
    </ul>
  </DocsArticle>
</template>
