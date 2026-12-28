<template>
  <DocsArticle path="/docs/what-is-cascade">
    <p>
      Cascade helps you map out how a software system should be built, record the technical
      decisions you have made and the ones that are still open, and generate a technical plan
      package that a coding agent can work from. It runs entirely in your browser and needs no
      account.
    </p>

    <h2>What you do with it</h2>
    <p>
      Choose <strong>Open the canvas</strong> to start from a blank canvas. Add a component to save the
      project locally. Select a component to rename, connect or refine it, or open
      <strong>Architecture review</strong> to see errors, warnings and open decisions. The Outline view
      lets you select, edit, and connect components without dragging. On the canvas, hold Alt while
      moving a component to bypass snapping.
    </p>
    <ol>
      <li>
        <strong>Place and connect components.</strong> Place components (gateways, services,
        workers, message brokers, databases, caches, external APIs and traffic sources) on a canvas
        and connect them. Web and mobile apps, functions, identity providers, object storage, CDNs,
        AI components such as agents and model providers, and custom components can be placed too:
        the plan describes them, and the simulation does not model them. A component's kind can be changed later, after a summary of what changes.
        Each typed connection has a kind, such as an HTTP call or publishing to a queue.
        Typed connections follow allowed combinations; any other pair can be recorded as a draft.
      </li>
      <li>
        <strong>Optionally add technologies, patterns and quality requirements.</strong> Choose them
        per component or for the whole system where you know them. Anything you leave out stays
        marked as not decided rather than being filled in silently.
      </li>
      <li>
        <strong>Review open decisions.</strong> The review checks the design as you edit it:
        missing pieces, settings that contradict each other, and patterns known to lose data or
        overload a system. Many issues come with a fix you can apply in one step.
      </li>
      <li>
        <strong>Generate plan.</strong> Generate plan downloads a ZIP for the design that is open or for the whole project:
        Markdown documents, a JSON copy of what it covers and, for each architecture, cloud or pipeline page it covers that is not empty, an SVG diagram with a Mermaid text version.
        The set of documents depends on what you have specified, and a design with blocking errors
        cannot be exported as a plan. Business requirements are not included; supply them separately.
        The package includes <code>PLAN-PROMPT.md</code>, written for whichever coding agent you
        use, and <code>AGENTS-SNIPPET.md</code>, a section you can copy into your agent's
        instructions file (Cascade never changes that file). It states its own readiness: a draft
        is marked as a draft. When every hosted component
        is mapped to Azure Container Apps, Azure Service Bus or Azure Database for PostgreSQL, you
        can also include a Bicep reference template. A GitHub Actions pipeline for Azure, AWS or Google Cloud can
        add a workflow reference, and a confirmed cloud design Terraform files for its core services.
        They are examples to adapt, not tested deployments.
      </li>
    </ol>

    <h2>Optional modes</h2>
    <ul>
      <li>
        <strong>Simulate.</strong> Simulation is an optional model: its results follow from the
        latencies, error rates and capacities you enter, and they are not measurements of real
        software. Simulated traffic flows through the design while you switch components off, slow
        them down or make them fail, and timeouts, retries, circuit breakers, queues and
        dead-letter queues respond the way they are configured.
      </li>
      <li>
        <strong>Cloud design and Pipeline.</strong> A cloud page records the services a system runs
        on, for Azure, AWS or Google Cloud, and how they connect. A pipeline page records the stages that build, test and deploy it, what starts them and their order. The plan package can then include reference files to adapt: a GitHub Actions workflow,
        Terraform files and, for Azure, a Bicep template. Cascade does not deploy or run them.
        Both open from the project menu, and neither needs an architecture. Each has its own review and its own plan,
        described in <code>cloud-design.md</code> or <code>pipeline.md</code>. A plan for the whole project describes the
        cloud in <code>deployment.md</code>.
      </li>
    </ul>
    <p>
      Simulate appears in the project once it has been saved. Neither optional mode is needed to
      generate a plan.
    </p>

    <h2>Who it is for</h2>
    <p>
      Engineers and architects use Cascade to record a technical design and its open decisions,
      then give the plan package to the coding agent they use, together with their business
      requirements. Stakeholders can review the design on the canvas or in the Outline view, which
      lists every component and connection as text.
    </p>
    <p>
      <strong>Cascade does not replace engineering review.</strong> A design that passes its review can still be wrong for your requirements. See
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
        them as a file or send someone a share link.
      </li>
      <li>
        Plan generation and simulation run on your device in WebAssembly. There is no server, no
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
      <li>It does not write your business requirements or business logic, and the plan package does not contain them.</li>
      <li>It does not run a coding agent or call an AI service.</li>
      <li>
        It does not generate application source code. The coding agent writes the code from the
        plan package and your business requirements.
      </li>
      <li>
        It does not build, test or deploy the reference files it exports. See
        <NuxtLink to="/docs/supported-features">Supported and not yet available</NuxtLink>.
      </li>
    </ul>
  </DocsArticle>
</template>
