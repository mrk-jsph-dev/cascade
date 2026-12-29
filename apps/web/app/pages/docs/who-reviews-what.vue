<template>
  <DocsArticle path="/docs/who-reviews-what">
    <p>
      Cascade checks what it can check automatically: the design's consistency, known anti-patterns,
      and which decisions are still open. For the optional reference files, Cascade's own CI checks
      the files it exports for representative designs with the Bicep CLI, actionlint, Terraform and OpenTofu.
      Everything else needs a person.
      <strong>Cascade does not replace engineering review.</strong>
    </p>

    <h2>What Cascade checks for you</h2>
    <ul>
      <li>
        <strong>The review</strong> finds design errors (for example a connection to a component that
        cannot receive it, or an operation with no route) and warns about patterns that lose data or
        overload a system, and lists the decisions that are still open. Errors
        block the plan. Warnings never block.
      </li>
      <li>
        <strong>Reference checks</strong> run in Cascade's CI, not in your browser: for
        representative designs, the Bicep template must build and pass strict lint, its parameter
        file must build, and the workflow must pass actionlint. The Terraform files must pass
        formatting, validation and a plan against a mocked cloud, with Terraform and with
        OpenTofu. No cloud is contacted, so this does not prove that a deployment works. The files exported for your own
        design are not checked. Their README lists the commands to run first.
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
          <td>Whether the design matches what the system must do.</td>
          <td>The canvas and its Outline view</td>
        </tr>
        <tr>
          <td>Architects</td>
          <td>
            Component boundaries, synchronous versus message-based communication, data ownership,
            and what must happen when a part fails (timeouts, retries, delivery limits).
          </td>
          <td>Details, Requirements and Review</td>
        </tr>
        <tr>
          <td>Whoever hands the plan to a coding agent</td>
          <td>
            The plan package before handing it over: its readiness status, the open decisions, and
            any item Cascade proposed that nobody has confirmed yet. Supply the business
            requirements alongside it; the package does not contain them.
          </td>
          <td>Review and Generate plan</td>
        </tr>
        <tr>
          <td>Engineers</td>
          <td>
            Whether the requirements are realistic and can be verified, and
            the coding agent's implementation plan before approving it.
          </td>
          <td>Requirements and the plan package</td>
        </tr>
        <tr>
          <td>Security reviewers</td>
          <td>
            Exposure of endpoints, identities and permissions in the reference template and
            workflow, and package versions and advisories at the time of implementation.
          </td>
          <td>Cloud services, pipeline stages and the exported reference files</td>
        </tr>
        <tr>
          <td>Operations</td>
          <td>
            Cloud services, scaling, environments and approvals, and how the system will actually
            be deployed. The reference files are examples and must be adapted before use.
          </td>
          <td>Cloud services, environments and pipeline stages</td>
        </tr>
      </tbody>
    </table>

    <h2>Before relying on a result</h2>
    <ul>
      <li>
        Technology facts come from a catalog snapshot. Re-check versions and advisories when
        implementation starts.
      </li>
      <li>
        Run the validators listed in the reference README, and review the templates, before using
        them against a real subscription or repository.
      </li>
    </ul>
  </DocsArticle>
</template>
