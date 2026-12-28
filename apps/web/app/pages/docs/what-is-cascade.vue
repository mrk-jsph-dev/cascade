<template>
  <DocsArticle path="/docs/what-is-cascade">
    <p>
      Cascade helps you design a software system, record the decisions you have made and the ones
      that are still open, and generate a technical plan that a coding agent can work from. It runs
      entirely in your browser and needs no account.
    </p>

    <h2>Three designs</h2>
    <p>
      Design an architecture, a cloud or a pipeline, each on its own or together in one project. Each has its own review and its own plan.
    </p>
    <ul>
      <li>
        <strong>Architecture:</strong> the parts of the system and how they work together. See
        <NuxtLink to="/docs/design-architecture">Design an architecture</NuxtLink>.
      </li>
      <li>
        <strong>Cloud:</strong> the services it runs on. See
        <NuxtLink to="/docs/design-cloud">Design a cloud</NuxtLink>.
      </li>
      <li>
        <strong>Pipeline:</strong> how a change is built, tested and deployed. See
        <NuxtLink to="/docs/design-pipeline">Design a pipeline</NuxtLink>.
      </li>
    </ul>
    <p>
      A cloud page records the services a system runs on, for Azure, AWS or Google Cloud, and how they connect. A pipeline page records the stages that build, test and deploy it, what starts them and their order. The plan package can then include reference files to adapt: a GitHub Actions workflow, Terraform files and, for Azure, a Bicep template. Cascade does not deploy or run them.
    </p>

    <h2>What you do with it</h2>
    <p>
      On <NuxtLink to="/app">Projects</NuxtLink>, choose <strong>New project</strong> and what to
      start with, or open a <NuxtLink to="/templates">template</NuxtLink>. The project is saved in
      this browser when you add something to it. The Outline view lets you select, edit and connect
      without dragging.
    </p>
    <ol>
      <li>
        <strong>Place and connect.</strong> In an architecture, place components (gateways, services,
        workers, message brokers, databases, caches, external APIs and traffic sources)
        and connect them. Others, such as web apps, functions and AI components, can be placed too: the plan describes them, and the simulation does not model them.
        Typed connections follow allowed combinations; any other pair can be recorded as a draft.
      </li>
      <li>
        <strong>Add detail where you know it.</strong> Record technologies, patterns and quality
        requirements for an architecture, what differs per environment for a cloud, and the steps of
        each stage for a pipeline. Decisions you leave open stay marked as open.
      </li>
      <li>
        <strong>Review open decisions.</strong> Each design's review checks it as you edit:
        missing pieces, settings that contradict each other, and choices that are known to cause
        problems. Many issues come with a fix you can apply in one step.
      </li>
      <li>
        <strong>Generate plan.</strong> Generate plan downloads a ZIP for the design that is open or for the whole project:
        Markdown documents, a JSON copy of what it covers and, for each architecture, cloud or pipeline page it covers that is not empty, an SVG diagram with a Mermaid text version.
        The set of documents depends on what you have specified, and a design with blocking errors
        cannot be exported as a plan. Business requirements are not included; supply them separately.
        The package says whether it is still a draft, and includes a prompt for the coding agent you use.
      </li>
    </ol>

    <h2>Simulation (optional)</h2>
    <p>
      An architecture can also be simulated: send traffic through it, switch components off or slow them down, and see
      how the parts react.
      Simulation is an optional model: its results follow from the latencies, error rates and capacities you enter, and they are not measurements of real software.
      No plan needs it. See <NuxtLink to="/docs/simulation-model">How the simulation models a system</NuxtLink>.
    </p>

    <h2>Who it is for</h2>
    <p>
      Engineers and architects use Cascade to record a design and its open decisions,
      then give the plan package to the coding agent they use, together with their business
      requirements. Stakeholders can review the design on the canvas or in the Outline view, which
      lists it as text.
    </p>
    <p>
      <strong>Cascade does not replace engineering review.</strong> A design that passes its review can still be wrong for your requirements. See
      <NuxtLink to="/docs/who-reviews-what">Who reviews what</NuxtLink>.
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
        Export projects you want to keep, or back up all of them from
        <NuxtLink to="/app/settings">Settings</NuxtLink>. Cascade reminds you to back up
        after 50 saves, or seven days, of changes that exist only in this browser (after 200 saves when the browser has
        granted persistent storage).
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
