<template>
  <DocsArticle path="/docs/supported-features">
    <p>
      Options that are not available yet stay visible in the interface, disabled, with the reason
      next to them. This page lists both sides in one place.
    </p>

    <h2>Supported in this release</h2>

    <h3>Projects</h3>
    <ul>
      <li>Projects saved in this browser, with import and export as <code>.cascade.json</code> files up to 5 MB.</li>
      <li>
        Share links: a link that contains the whole design, for links up to 8,000 characters. Whoever
        opens it sees a preview and can save their own copy. Cascade does not upload the design,
        and a link cannot be withdrawn or updated after you send it. Larger designs can be sent as
        an exported file.
      </li>
      <li>Offline use after the first visit, including the reviews and simulation once a project has been opened.</li>
      <li>
        A backup of every project in one file, or several when there are more than 500 projects or
        64 MB, restored through the same import. Backups hold each project's current version, not
        its version history or saved runs.
      </li>
      <li>
        Version history, from the project menu: save the current design as a named version, see what
        changed between two versions, and restore one as a single step you can undo. Cascade also
        keeps up to 20 automatic versions while you edit, at least five minutes apart, and the designs of the
        last 10 plans you generated. History stays in this browser and is not part of exports, share links or backups.
      </li>
      <li>A starter template, two AI designs that are not simulated (a support assistant and document extraction), and four example architectures (e-commerce, flash sale, digital wallet, notification hub), each opened as your own copy.</li>
      <li>Up to 100 components, 300 connections and 20 scenarios per project.</li>
    </ul>

    <h3>Design and validation</h3>
    <ul>
      <li>
        Eight simulated component kinds: gateway, service, worker, message broker, database
        (PostgreSQL or SQL Server), cache (Redis-compatible), traffic source and external API.
        Twelve described kinds that the plan lists but the simulation does not model: web app,
        mobile app, function, identity provider, object storage, CDN, model provider, model
        gateway, vector index, AI agent, tool server and custom component.
      </li>
      <li>
        Five connection kinds: HTTP call, publish, consume, persistence and cache. Typed connections
        follow allowed combinations; any other pair can be recorded as a draft. A connection to or
        from a described component records what it is for, in your words.
      </li>
      <li>Operations, contracts, broker queues and topics, and resilience policies per component.</li>
      <li>
        Optional technologies from Cascade's catalog, engineering patterns and quality requirements,
        per component or for the whole system, each either decided or left open.
      </li>
      <li>
        Four languages for services, workers and gateways: C# (on .NET), TypeScript (on Node.js),
        Python and Java. The options for API style, data access, validation, logging, messaging,
        cache and proxy follow the language, and changing the language clears the choices that are
        only for another language, in one undoable step.
      </li>
      <li>
        Technology choices for web and mobile apps, functions, identity providers, object storage,
        CDNs and AI components, from a list checked against each project's official pages. They are
        recorded in the plan; Cascade does not check them against your repository.
      </li>
      <li>
        For a design with AI components, patterns such as guardrails, human approval and an
        evaluation suite, and a plan section that lists questions to settle, such as what data may
        be sent to a model. Cascade does not answer them for you and does not call any AI service.
      </li>
      <li>
        Architecture decisions, each with a title, the decision, its rationale, a status (proposed,
        accepted or superseded) and links to the parts of the design it is about.
      </li>
      <li>
        Changing a component's kind, for example from service to web app, in one undoable step.
        A summary first lists what is kept, converted or cleared.
      </li>
      <li>
        A review for each design (architecture, cloud and pipeline) with one-step fixes, the list of open decisions, a practice score, and an
        Outline view of the whole design as text.
      </li>
    </ul>

    <h3>Plan package</h3>
    <ul>
      <li>
        Generate plan downloads a ZIP for the design that is open or for the whole project: Markdown documents, a JSON copy of what it covers and, for each architecture, cloud or pipeline page it covers that is not empty, an SVG diagram with a Mermaid text version. The set of documents depends on what
        you have specified, and a design with blocking errors cannot be exported as a plan. Business
        requirements are not included; supply them separately.
      </li>
      <li>
        A change plan covers only what changed since an earlier design: a plan you generated in this
        browser, a version you named, or the <code>architecture.json</code> or <code>design.json</code> of an earlier plan. It holds
        the whole updated plan, a list of the changes in <code>CHANGES.md</code> and a prompt that asks
        the agent to plan the change, not a rebuild. Simulation and modeling settings, pages and layout are
        listed apart, as nothing to build. Notes cannot be compared with such a file,
        which leaves them out.
      </li>
      <li>The package states its readiness and includes <code>PLAN-PROMPT.md</code> for the coding agent you use.</li>
      <li>The package includes <code>AGENTS-SNIPPET.md</code>, a section to copy into an agent instructions file such as <code>AGENTS.md</code> or <code>CLAUDE.md</code>. Cascade never creates or changes that file.</li>
      <li>Each recorded architecture decision becomes one Markdown record in a <code>decisions/</code> folder, numbered in the order the design lists them.</li>
    </ul>

    <h3>Cloud design and Pipeline</h3>
    <ul>
      <li>
        A cloud page records the services a system runs on, for Azure, AWS or Google Cloud, and how
        they connect. A pipeline page records the stages that build, test and deploy it, what starts them and their order. The plan package can then include reference files to
        adapt: a GitHub Actions workflow, Terraform files and, for Azure, a Bicep template. Cascade does not deploy or run them.
      </li>
      <li>
        Ready-made steps set up the runtime, build, test and check dependencies for .NET, Node.js
        (npm or pnpm), Python (pip or uv) and Java (Maven or Gradle). They use each tool's usual
        commands, so the repository has to be laid out for them; the workflow file's README lists
        what each tool expects. For anything else, add your own command as a custom step.
      </li>
      <li>
        Both are pages of a project and open from the project menu. New project asks whether to start with
        an architecture, a cloud page, a pipeline page or a template. Neither a cloud design nor a pipeline
        needs an architecture.
      </li>
      <li>
        A project has one pipeline, of up to 30 stages with up to 20 steps each. Start empty or let Cascade suggest
        stages from the design's languages, cloud and environments. An arrow means that a stage waits for another
        one. You choose what starts the pipeline and, for each stage, which of those starts it runs for and
        whether it also runs after a failure.
      </li>
      <li>
        Steps come from a list of common delivery practices, each with a source, or are your own: a command or a step
        named in your words. The workflow file can include source and build steps, unit tests, dependency, secret and image
        scans, a software bill of materials, container images, cloud sign-in and app deployment. The list marks the steps it
        cannot write. The plan describes them all the same, and in the workflow file they stop the run with an
        error until you write them.
      </li>
      <li>
        The app deployment step changes the image of a service that already runs on Azure Container Apps,
        Amazon ECS on Fargate or Cloud Run. It has not been run against a cloud account.
      </li>
      <li>
        A design has one main cloud, which you can change at the top of a cloud page. Its services come from the catalog, which covers common ones
        and not every service the provider offers. Any other service can be added in your own
        words; the plan marks it as your choice, not checked against the catalog. Each choice can
        be decided, left open or left to the coding agent.
      </li>
      <li>
        A service can run several components, or none, such as a network or a secret store. It can
        have notes, and for each environment whether it is used and its size in your own words.
        Cascade does not check sizes or prices.
      </li>
      <li>
        For AWS and Google Cloud, the catalog has a service for each kind of component except mobile
        apps and custom components. Each one was checked on an official page of that provider, and
        <code>deployment.md</code> gives the page, the date and the limits noted there.
      </li>
      <li>
        On Google Cloud, message brokers map to Pub/Sub. It has its own API, so the review warns
        when a component that uses the broker has a RabbitMQ client. On Azure, brokers map to
        Service Bus, and the same warning applies there. The catalog has a Pub/Sub client and a
        Service Bus client for each language.
      </li>
      <li>
        Cascade can suggest a service for each component, and suggests matches again when you choose
        another cloud. A suggestion counts as decided only after you confirm it. A component without
        a match is named, and services named in your own words stay.
      </li>
      <li>
        A cloud plan holds <code>cloud-design.md</code> and a pipeline plan <code>pipeline.md</code>, each with
        <code>design.json</code>, a copy you can import. A plan for the whole project holds
        <code>deployment.md</code> and <code>pipeline.md</code>.
        Three optional references can be added to it when the design supports them: a Bicep template,
        a GitHub Actions workflow and Terraform files. They are examples to adapt:
        Cascade's own tests check representative examples with Bicep, actionlint, Terraform and OpenTofu, but
        Cascade has never deployed them. Check yours with the tools listed in their README.
      </li>
      <li>
        The Bicep template needs Azure, and every component must run on a service
        it covers, one component per service. It leaves out services that run no component; its
        README lists them.
      </li>
      <li>
        The Terraform files work for Azure, AWS and Google Cloud, with Terraform or OpenTofu 1.11 or later. They cover
        containers, PostgreSQL, SQL Server, Valkey or Redis caches, object storage and messaging. They
        can cover part of a design; their README lists what they leave out. Your network,
        images, sizes and passwords are values you fill in.
      </li>
    </ul>

    <h3>Simulation (optional)</h3>
    <ul>
      <li>Five traffic patterns and six fault kinds; see <NuxtLink to="/docs/simulation-model">How the simulation models a system</NuxtLink>.</li>
      <li>Playback with pause, step and speed controls, per-second metrics and an event log.</li>
      <li>Saved runs (the newest 20 per project, plus any you pin) that replay identically.</li>
    </ul>

    <h2>Not available yet</h2>
    <table>
      <thead>
        <tr>
          <th scope="col">
            Feature
          </th>
          <th scope="col">
            Status in this release
          </th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Application source code</td>
          <td>Not generated. The coding agent writes it from the plan package and your business requirements.</td>
        </tr>
        <tr>
          <td>Technologies for Go services</td>
          <td>Not in the catalog. Technology choices for services, workers and gateways cover .NET, Node.js, Python and Java only.</td>
        </tr>
        <tr>
          <td>Infrastructure reference for serverless functions</td>
          <td>
            Recorded in the plan: Azure Functions, AWS Lambda or Cloud Run functions. The optional
            Terraform files leave them out, and the Bicep template stays disabled with the reason.
          </td>
        </tr>
        <tr>
          <td>Services of other clouds, and pipelines on other platforms</td>
          <td>The catalog covers Azure, AWS and Google Cloud only; name anything else in your own words. Another pipeline platform can be named too, but the workflow file is for GitHub Actions only.</td>
        </tr>
        <tr>
          <td>A workflow that runs the Terraform files, or deploys to services other than those three</td>
          <td>The steps can be planned, but the workflow file stops at them until you write them. Your own command can be added as a custom step.</td>
        </tr>
        <tr>
          <td>Azure SQL Database and Azure Managed Redis in the Bicep template</td>
          <td>Not covered; the template stays disabled with the reason. The Terraform files cover both.</td>
        </tr>
        <tr>
          <td>Amazon MQ, networks, DNS, sign-in, web hosting and AI services in the Terraform files</td>
          <td>Recorded in the plan and listed as left out. The files take your existing network as values.</td>
        </tr>
        <tr>
          <td>Deploying or creating cloud resources</td>
          <td>Not available, by design. Cascade never signs in to a cloud or runs a pipeline.</td>
        </tr>
        <tr>
          <td>Trace explorer for individual requests</td>
          <td>Not available. The event log shows every event of a run.</td>
        </tr>
      </tbody>
    </table>
  </DocsArticle>
</template>
