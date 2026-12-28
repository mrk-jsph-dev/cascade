<template>
  <DocsArticle path="/docs/design-cloud">
    <p>
      A cloud design shows the services a system runs on and how they connect, for Azure, AWS or
      Google Cloud. It works on its own, or beside an architecture in the same project.
    </p>

    <h2>The steps</h2>
    <ol>
      <li>
        <strong>Start.</strong> On Projects, choose New project, then Cloud. You can also start from
        a <NuxtLink to="/templates?design=cloud">template</NuxtLink>. In a project that is already
        open, add a cloud page from the project menu.
      </li>
      <li>
        <strong>Choose the cloud.</strong> You can also leave it open and name services in your own
        words.
      </li>
      <li>
        <strong>Place services and connect them.</strong> The catalog has common services, each
        checked on a page of its provider. If the project has components, Cascade can suggest a
        service for each one. A suggestion counts only after you confirm it.
      </li>
      <li>
        <strong>Say what differs per environment.</strong> For each environment, choose whether a
        service is used, its size in your own words and its number of copies.
      </li>
      <li>
        <strong>Review, then generate the plan.</strong> Cloud review lists what is missing or
        risky.
      </li>
    </ol>

    <h2>What is checked</h2>
    <p>
      Components without a service, services that are used nowhere, too few copies in production
      where the provider gives a number, and designs that do not mention monitoring or how
      credentials are handled. Prices, sizes and quotas are not checked. <NuxtLink
        to="/docs/rules"
      >Validation rules</NuxtLink> has every check with its source.
    </p>

    <h2>What the plan contains</h2>
    <ul>
      <li>
        <code>cloud-design.md</code>: the services, their connections and their notes, with the
        provider's page for each.
      </li>
      <li>
        <code>environments.md</code>, when the design has environments.
      </li>
      <li>
        A diagram of each cloud page, <code>design.json</code>, which you can import again, and
        <code>PLAN-PROMPT.md</code>.
      </li>
      <li>
        If you choose them: Terraform files for the core services of all three clouds, or a Bicep
        template for Azure.
      </li>
    </ul>

    <h2>Before you use the example files</h2>
    <p>
      They cover services that run a component, and list what they leave out. Cascade has never
      deployed them, and never signs in to a cloud. Read them, fill in the values, and look at what
      <code>terraform plan</code> would create before you apply anything.
    </p>
  </DocsArticle>
</template>
