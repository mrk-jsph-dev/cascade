<template>
  <DocsArticle path="/docs/what-is-cascade">
    <p>
      Cascade is a canvas for software systems. Draw one as you would on a whiteboard, say what things are and what
      they must do when you are ready, and generate a technical plan that a coding agent can work
      from. It is free and open source, runs entirely in your browser and needs no account.
    </p>

    <h2>What you do with it</h2>
    <p>
      One canvas holds plain boxes and arrows, components, cloud services and pipeline stages, mixed as you like. Nothing needs a type before you draw it.
    </p>
    <ol>
      <li>
        <strong>Draw.</strong> <NuxtLink to="/app/sketch">Open the canvas</NuxtLink>, pick a tool and drag, or open a
        <NuxtLink to="/templates">template</NuxtLink>. The project is saved in this browser when you add something
        to it.
      </li>
      <li>
        <strong>Say what things are.</strong> Turn a box into a component, a cloud service or a pipeline stage, or add one
        with its type at once. Typed connections follow allowed combinations; any other pair can be recorded as a draft.
      </li>
      <li>
        <strong>Add what they must do.</strong> Plain questions, such as “What if it fails?”, become the requirements
        in the plan. Decisions you leave open stay marked as open.
      </li>
      <li>
        <strong>Generate plan.</strong> Generate plan downloads a ZIP that covers the whole project, or one part of it: Markdown documents, a JSON copy of the design and, for each page the plan covers, an SVG diagram with a Mermaid text version. The set of documents depends on what you have specified, and a design with blocking errors cannot be exported as a plan. Business requirements are not included; supply them separately.
        The package says whether it is still a draft, and includes a prompt for the coding agent you use.
      </li>
    </ol>
    <p>
      <NuxtLink to="/docs/design">Design on the canvas</NuxtLink> goes through each step.
      The Outline view lists the same design as text, and lets you select, edit and connect without dragging.
    </p>

    <h2>Clouds and pipelines</h2>
    <p>
      Cloud services say what a system runs on, for Azure, AWS or Google Cloud. Pipeline stages say how it is built, tested and deployed. The plan package can then include reference files to adapt: a GitHub Actions workflow, Terraform files and, for Azure, a Bicep template. Cascade does not deploy or run them.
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
        Plan generation runs on your device in WebAssembly. There is no server, no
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
