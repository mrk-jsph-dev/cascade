<template>
  <DocsArticle path="/docs/who-reviews-what">
    <p>
      Cascade checks what it can check automatically: the design's consistency, known anti-patterns,
      which decisions are still open, and, for the optional Code scaffold, package compatibility,
      known advisories and, in its own CI, that generated projects for the tested profiles build,
      pass their tests and start. Everything else needs a person.
      <strong>Cascade does not replace engineering review.</strong>
    </p>

    <h2>What Cascade checks for you</h2>
    <ul>
      <li>
        <strong>Design review</strong> finds design errors (for example a connection to a component that
        cannot receive it, or an operation with no route) and warns about patterns that lose data or
        overload a system, and lists the decisions that are still open. Errors in the design itself
        block the plan package, simulation and code generation; errors that concern only simulation
        or code generation block only that one. Warnings never block.
      </li>
      <li>
        <strong>Compatibility</strong> checks that the chosen libraries and versions work together,
        and flags package versions with a known security advisory as of the catalog's snapshot date.
        Cascade does not look up new advisories while you work.
      </li>
      <li>
        <strong>Generated-project verification</strong> runs in Cascade's CI, not in your browser:
        every curated example is generated with every tested profile, built with warnings treated as
        errors, tested, scanned for vulnerable packages, started with Docker Compose and smoke-tested.
      </li>
    </ul>

    <h2>What people review</h2>
    <table>
      <thead>
        <tr>
          <th scope="col">
            Reviewer
          </th>
          <th scope="col">
            Reviews
          </th>
          <th scope="col">
            Where in Cascade
          </th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Stakeholders and product owners</td>
          <td>Whether the components and their interactions match what the system must do.</td>
          <td>The Design canvas and its Outline view</td>
        </tr>
        <tr>
          <td>Architects</td>
          <td>
            Component boundaries, synchronous versus message-based communication, data ownership,
            and the resilience settings (timeouts, retries, circuit breakers, delivery limits).
          </td>
          <td>Design inspectors and Design review</td>
        </tr>
        <tr>
          <td>Whoever hands the plan to a coding agent</td>
          <td>
            The plan package before handing it over: its readiness status, the open decisions, and
            any item Cascade proposed that nobody has confirmed yet. Supply the business
            requirements alongside it; the package does not contain them.
          </td>
          <td>Design review and Generate plan</td>
        </tr>
        <tr>
          <td>Engineers</td>
          <td>
            Whether simulated behaviour is plausible given realistic latencies and error rates, and
            the generated code before building on it: replace every <code>SAMPLE:</code> section,
            add authentication, authorization and real validation rules.
          </td>
          <td>The Simulation Lab and Code scaffold › Code Blueprint</td>
        </tr>
        <tr>
          <td>Security reviewers</td>
          <td>
            Package versions and advisories at the time of use, secrets handling (the generated
            <code>.env</code> holds development credentials only), and exposure of endpoints.
          </td>
          <td>Code scaffold › Dependency Studio and Code scaffold › Compatibility</td>
        </tr>
        <tr>
          <td>Operations</td>
          <td>
            Container images, health checks, configuration and how the system will be deployed.
            The generated Docker Compose stack is for local development only.
          </td>
          <td>Code scaffold › Scaffold Studio and Code scaffold › Export</td>
        </tr>
      </tbody>
    </table>

    <h2>Before relying on a result</h2>
    <ul>
      <li>
        Check that the simulation inputs are realistic. Simulated numbers follow directly from the
        latencies, error rates and capacities you entered.
      </li>
      <li>
        Re-check package advisories when you start using a generated project; the catalog is a
        snapshot.
      </li>
      <li>
        Treat a generated scaffold as a starting point that has passed a build and a smoke test.
        It still needs the review described above before it runs anywhere but your machine.
      </li>
    </ul>
  </DocsArticle>
</template>
