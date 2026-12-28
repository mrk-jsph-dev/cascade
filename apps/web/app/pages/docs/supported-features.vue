<template>
  <DocsArticle path="/docs/supported-features">
    <p>
      Options that are not available yet stay visible in the interface, disabled, with the reason
      next to them. This page lists both sides in one place.
    </p>

    <h2>Supported in this release</h2>

    <h3>Projects</h3>
    <ul>
      <li>Saved in this browser, with import and export as <code>.cascade.json</code> files up to 5 MB.</li>
      <li>Up to 100 components, 300 connections and 20 scenarios per project, 100 cloud services with 300 connections, and 30 stages with up to 20 steps each.</li>
      <li>
        Share links up to 8,000 characters that contain the whole design. Cascade does not upload it, and a link cannot
        be withdrawn or updated after you send it.
      </li>
      <li>
        Version history: versions you name, up to 20 automatic ones, and the designs of the last 10 plans you
        generated. Compare two versions or restore one. History stays in this browser and is not part of exports,
        share links or backups.
      </li>
      <li>
        A backup of every project's current version, in several files when there are more than 500 projects or 64 MB,
        restored through the same import.
      </li>
      <li>Offline use after the first visit, including reviews and simulation once a project has been opened.</li>
      <li>Thirteen <NuxtLink to="/templates">templates</NuxtLink>: seven architectures, three clouds and three pipelines.</li>
    </ul>

    <h3>Every design</h3>
    <ul>
      <li>
        A project holds an architecture, a cloud or a pipeline, or several of them. None of them needs another, and
        each has its own review and its own plan.
      </li>
      <li>
        A cloud page records the services a system runs on, for Azure, AWS or Google Cloud, and how they connect. A pipeline page records the stages that build, test and deploy it, what starts them and their order. The plan package can then include reference files to adapt: a GitHub Actions workflow, Terraform files and, for Azure, a Bicep template. Cascade does not deploy or run them.
      </li>
      <li>Each review has one-step fixes for many issues, the open decisions and a practice score. The Outline view shows the design as text.</li>
    </ul>

    <h3>Plan package</h3>
    <ul>
      <li>
        Generate plan downloads a ZIP for the design that is open or for the whole project: Markdown documents, a JSON copy of what it covers and, for each architecture, cloud or pipeline page it covers that is not empty, an SVG diagram with a Mermaid text version. The set of documents depends on what you have specified, and a design with blocking errors cannot be exported as a plan. Business requirements are not included; supply them separately.
      </li>
      <li>
        It includes <code>PLAN-PROMPT.md</code> for the coding agent you use, and <code>AGENTS-SNIPPET.md</code>, a
        section to copy into its instructions file. Cascade never changes that file.
      </li>
      <li>
        A change plan adds <code>CHANGES.md</code>, a list of what changed since an earlier plan or a version you
        named, and asks the agent to plan only that.
      </li>
    </ul>

    <h3>Architecture</h3>
    <p>See <NuxtLink to="/docs/design-architecture">Design an architecture</NuxtLink> for the steps.</p>
    <ul>
      <li>
        Eight simulated component kinds: gateway, service, worker, message broker, database (PostgreSQL or SQL
        Server), cache (Redis-compatible), traffic source and external API.
      </li>
      <li>
        Twelve kinds that the plan describes and the simulation leaves out: web app, mobile app, function, identity
        provider, object storage, CDN, model provider, model gateway, vector index, AI agent, tool server and custom
        component.
      </li>
      <li>
        HTTP, publish, consume, persistence and cache connections. Typed connections follow allowed combinations; any other pair can be recorded as a draft.
      </li>
      <li>
        Technologies for C# (on .NET), TypeScript (on Node.js), Python and Java, and for web and mobile apps,
        functions, storage, sign-in and AI components. Cascade does not check them against your repository.
      </li>
      <li>Engineering patterns, quality requirements and architecture decisions, each decided or left open.</li>
    </ul>

    <h3>Cloud</h3>
    <p>See <NuxtLink to="/docs/design-cloud">Design a cloud</NuxtLink> for the steps.</p>
    <ul>
      <li>
        One main cloud per project: Azure, AWS or Google Cloud. The catalog covers common services, each checked on an
        official page. Name any other service in your own words; the plan marks it as not checked.
      </li>
      <li>For each environment: whether a service is used, its size in your own words and its number of copies. Sizes and prices are not checked.</li>
    </ul>

    <h3>Pipeline</h3>
    <p>See <NuxtLink to="/docs/design-pipeline">Design a pipeline</NuxtLink> for the steps.</p>
    <ul>
      <li>One pipeline per project, with steps from a list of delivery practices, each with a source, or your own commands.</li>
      <li>
        Ready-made build and test steps for .NET, Node.js (npm or pnpm), Python (pip or uv) and Java (Maven or
        Gradle). They use each tool's usual commands, and the workflow's README lists what each tool expects.
      </li>
    </ul>

    <h3>Example files (optional)</h3>
    <p>
      They are examples to adapt. Cascade's tests check representative ones with Bicep, actionlint, Terraform and
      OpenTofu, but Cascade has never deployed them.
    </p>
    <ul>
      <li>
        <strong>GitHub Actions workflow:</strong> stops with an error at each step Cascade cannot write, until you
        write it. It can change the image of an app that already runs on Azure Container Apps, Amazon ECS on Fargate
        or Cloud Run.
      </li>
      <li>
        <strong>Terraform files:</strong> for all three clouds, with Terraform or OpenTofu 1.11 or later. They cover
        containers, PostgreSQL, SQL Server, Valkey or Redis caches, object storage and messaging. Their README lists
        what they leave out.
      </li>
      <li>
        <strong>Bicep template:</strong> for Azure only, when every component runs on a service it covers, one
        component per service.
      </li>
    </ul>

    <h3>Simulation (optional, architecture only)</h3>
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
