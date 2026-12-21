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
      <li>Offline use after the first visit, including Design review and simulation once a project has been opened.</li>
      <li>
        A backup of every project in one file, or several when there are more than 500 projects or
        64 MB, restored through the same import. Backups hold each project's current version, not
        its revision history or saved runs.
      </li>
      <li>Four templates (e-commerce, flash sale, digital wallet, notification hub), each opened as your own copy.</li>
      <li>Up to 100 components, 300 connections and 20 scenarios per project.</li>
    </ul>

    <h3>Design and validation</h3>
    <ul>
      <li>
        Eight component kinds: gateway, service, worker, message broker, database (PostgreSQL or
        SQL Server), cache (Redis-compatible), traffic source and external API.
      </li>
      <li>
        Five connection kinds: HTTP call, publish, consume, persistence and cache. Typed connections
        follow allowed combinations; any other pair can be recorded as a draft.
      </li>
      <li>Operations, contracts, broker queues and topics, and resilience policies per component.</li>
      <li>
        Optional technologies from Cascade's catalog, engineering patterns and quality requirements,
        per component or for the whole system, each either decided or left open.
      </li>
      <li>
        Design review with one-step fixes, the list of open decisions, a practice score, and an
        Outline view of the whole design as text.
      </li>
    </ul>

    <h3>Plan package</h3>
    <ul>
      <li>
        Generate plan downloads a ZIP with Markdown documents, a JSON copy of the design and, when
        there are components, an SVG diagram. The set of documents depends on what you have
        specified, and a design with blocking errors cannot be exported as a plan. Business
        requirements are not included; supply them separately.
      </li>
      <li>The package states its readiness and includes <code>PLAN-PROMPT.md</code> for the coding agent you use.</li>
    </ul>

    <h3>Deployment and pipeline</h3>
    <ul>
      <li>
        Deployment and pipeline, in the project menu, records where each component runs on Azure
        (Container Apps, Azure Database for PostgreSQL Flexible Server, Service Bus and the other
        Azure services in the catalog), the environments, and the pipeline stages on GitHub
        Actions. Each choice can be decided, left open or left to the coding agent.
      </li>
      <li>
        The plan package then includes <code>deployment.md</code> and <code>pipeline.md</code>.
        Two optional references can be added to it: a Bicep template and a GitHub Actions workflow,
        when every hosted service is one the template covers. They are examples to adapt:
        Cascade's own tests build and lint representative examples with Bicep and actionlint, but
        Cascade has never deployed or run them. Check yours with the tools listed in their README.
      </li>
    </ul>

    <h3>Simulation (optional)</h3>
    <ul>
      <li>Five traffic patterns and six fault kinds; see <NuxtLink to="/docs/simulation-model">How the simulation models a system</NuxtLink>.</li>
      <li>Playback with pause, step and speed controls, per-second metrics and an event log.</li>
      <li>Saved runs (the newest 20 per project, plus any you pin) that replay identically.</li>
    </ul>

    <h3>Code scaffold (optional)</h3>
    <p>Code scaffold is still available and generates .NET projects only.</p>
    <ul>
      <li>.NET 10 services, workers and a YARP gateway.</li>
      <li>
        Four tested profiles combining Minimal APIs or controllers, EF Core or Dapper, data
        annotations or FluentValidation, and built-in logging or Serilog. Combinations outside these
        profiles are blocked, with a fix that applies the nearest profile.
      </li>
      <li>RabbitMQ messaging, a Redis-compatible cache (Valkey locally) and PostgreSQL or SQL Server.</li>
      <li>One deployment target: local Docker Compose.</li>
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
          <td>Java, Node.js, Python and Go services</td>
          <td>Listed on Code scaffold › Scaffold Studio, disabled. Only .NET services are generated.</td>
        </tr>
        <tr>
          <td>TypeScript API client and web front end</td>
          <td>Not generated.</td>
        </tr>
        <tr>
          <td>Deployment designs for AWS and Google Cloud, and pipelines on other platforms</td>
          <td>Not available. Deployment and pipeline supports Azure and GitHub Actions only.</td>
        </tr>
        <tr>
          <td>Infrastructure reference for Azure SQL Database and Azure Managed Redis</td>
          <td>Recorded in the plan, but the optional Bicep template does not cover them; it stays disabled with the reason.</td>
        </tr>
        <tr>
          <td>Cloud deployment targets in Code scaffold (Azure, AWS, Google Cloud)</td>
          <td>Listed as deployment targets, disabled. Cascade never creates cloud resources.</td>
        </tr>
        <tr>
          <td>Generated documentation and sample data options</td>
          <td>Disabled. Every solution includes a README; seed data is not generated.</td>
        </tr>
        <tr>
          <td>Trace explorer for individual requests</td>
          <td>Not available. The event log shows every event of a run.</td>
        </tr>
      </tbody>
    </table>
  </DocsArticle>
</template>
