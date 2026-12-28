<template>
  <DocsArticle path="/docs/pattern-web-app-azure">
    <p>
      A web app runs in Azure Container Apps and keeps its data in PostgreSQL. This is a cloud
      design: it says which services the system uses, not how the code is built. It is based on the
      Microsoft pages below. None of them describes exactly this design.
    </p>

    <h2>Follow a request</h2>
    <ol>
      <li>
        A visitor reaches the web app at the public address of Container Apps.
      </li>
      <li>
        The web app reads and writes its data in PostgreSQL, over the virtual network.
      </li>
      <li>
        It reads the database password from Key Vault.
      </li>
      <li>
        Container Apps gets the app's image from Container Registry, and Azure Monitor collects logs
        and metrics.
      </li>
    </ol>

    <h2>Why it is built this way</h2>
    <ul>
      <li>
        <strong>At least three copies in production.</strong> Microsoft's service guide asks for at
        least three replicas of an app that is reached over the network (<a
          href="https://learn.microsoft.com/en-us/azure/well-architected/service-guides/azure-container-apps"
          rel="noopener"
        >Container Apps service guide</a>). The number of copies above that is the template's own
        example, not advice.
      </li>
      <li>
        <strong>The database has no public address.</strong> With private access, PostgreSQL gets
        its own subnet and is reached from the same virtual network (<a
          href="https://learn.microsoft.com/en-us/azure/postgresql/network/concepts-networking-private"
          rel="noopener"
        >private access</a>).
      </li>
      <li>
        <strong>The network comes first.</strong> The network type of a Container Apps environment
        cannot be changed after you create it (<a
          href="https://learn.microsoft.com/en-us/azure/container-apps/networking"
          rel="noopener"
        >networking in Container Apps</a>).
      </li>
      <li>
        <strong>Secrets stay in Key Vault.</strong> The service guide advises storing secrets there,
        and signing in to other services with managed identities.
      </li>
      <li>
        <strong>Logs, metrics and images.</strong> Microsoft's example of microservices on Container
        Apps uses Azure Monitor and Container Registry for them (<a
          href="https://learn.microsoft.com/en-us/azure/architecture/example-scenario/serverless/microservices-with-container-apps"
          rel="noopener"
        >microservices with Container Apps</a>).
      </li>
    </ul>

    <h2>What differs from the sources</h2>
    <ul>
      <li>
        Microsoft's example has several microservices with Service Bus, Cosmos DB, DocumentDB and
        Redis. This one has a single app and PostgreSQL.
      </li>
      <li>
        The service guide also covers a web application firewall, private endpoints and more than
        one region. The template has none of them.
      </li>
    </ul>

    <h2>What the example files leave out</h2>
    <p>
      The Bicep and Terraform files create the container app, a workspace for its logs and the
      database. They do not create the virtual network, Key Vault or the registry, and they do not
      set up private access to the database. The README beside the files lists the rest.
    </p>

    <h2>What to decide</h2>
    <ul>
      <li>
        How the web app signs in its users. The template does not say.
      </li>
      <li>
        How long backups are kept, and who can restore them.
      </li>
      <li>
        The size of the app and the database. Cascade does not check sizes or prices.
      </li>
    </ul>
  </DocsArticle>
</template>
