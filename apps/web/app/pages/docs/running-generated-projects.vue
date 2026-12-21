<template>
  <DocsArticle path="/docs/running-generated-projects">
    <p>
      Code scaffold is still available and generates .NET projects only. It is optional: the
      technical plan package from Generate plan does not need it. Code scaffold › Export downloads
      a ZIP with a .NET solution for your design. Its own
      <code>README.md</code> lists the components, their local addresses and the exact package and
      image versions it uses; the steps below are the same for every generated solution.
    </p>

    <h2>Requirements</h2>
    <ul>
      <li>The .NET 10 SDK.</li>
      <li>Docker with Compose v2.</li>
    </ul>

    <h2>Start the stack</h2>
    <pre><code>cp .env.example .env
docker compose up --build --wait</code></pre>
    <p>
      Compose builds a container per component, starts the databases, broker and cache the design
      uses, applies database migrations through one-off <code>migrate</code> services, and waits
      until every component reports healthy. The generated <code>.env</code> contains development
      credentials only.
    </p>

    <h2>Run the tests</h2>
    <p>When the solution includes tests:</p>
    <pre><code>dotnet test
SMOKE_TESTS=1 dotnet test --project tests/Smoke.Tests</code></pre>
    <p>
      The first command runs the contract tests. The second runs the smoke tests against the
      running stack: it calls the gateway's routes and checks that the resulting messages reach the
      consumers that keep an inbox.
    </p>

    <h2>What is real and what is sample</h2>
    <ul>
      <li>
        <strong>Real, and meant to be kept:</strong> the project structure and build settings,
        endpoints and routes, typed HTTP clients with the design's timeouts, retries and circuit
        breakers, the messaging topology with delivery limits and dead-letter queues, the
        transactional outbox and inbox where the design uses them, health checks and container
        images.
      </li>
      <li>
        <strong>Sample, and meant to be replaced:</strong> handler bodies, which follow the design's
        steps but store placeholder records, and sample request and response data. Search the code
        for <code>SAMPLE:</code>.
      </li>
      <li>
        External APIs in the design are answered locally by a generated stub project, so the stack
        runs without network access to third parties.
      </li>
    </ul>

    <h2>How generated projects are verified</h2>
    <p>
      Cascade does not compile or run code in your browser. Each tested profile is verified in
      Cascade's CI: every curated example is generated with it, built with warnings treated as
      errors, tested, checked for vulnerable or deprecated packages, linted (Dockerfiles and
      workflows), started with Compose and smoke-tested. Code scaffold › Export shows the date each
      profile last passed. The solution for your own design uses the same templates, but Cascade
      does not build or run it.
    </p>

    <h2>Before you build on it</h2>
    <ul>
      <li>Replace every <code>SAMPLE:</code> section with your business logic.</li>
      <li>Add authentication and authorization; the generated endpoints have none.</li>
      <li>
        Replace development credentials and the local Compose setup with your own configuration and
        deployment.
      </li>
      <li>
        Check package advisories again. Versions come from Cascade's catalog snapshot, whose date is
        shown on Code scaffold › Dependency Studio and in the generated README.
      </li>
    </ul>
  </DocsArticle>
</template>
