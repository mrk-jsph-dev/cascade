<template>
  <DocsArticle path="/docs/pattern-web-app-google-cloud">
    <p>
      A web app runs in Cloud Run behind a load balancer and keeps its data in Cloud SQL for
      PostgreSQL. This is a cloud design: it says which services the system uses, not how the code
      is built. It is based on the Google pages below. None of them describes exactly this design.
    </p>

    <h2>Follow a request</h2>
    <ol>
      <li>
        Cloud Load Balancing receives the request and forwards it to Cloud Run.
      </li>
      <li>
        The web app reads and writes its data in Cloud SQL, at a private address.
      </li>
      <li>
        It gets the database password from Secret Manager.
      </li>
      <li>
        Cloud Run gets the app's image from Artifact Registry, and Google Cloud Observability
        collects logs and metrics.
      </li>
    </ol>

    <h2>Why it is built this way</h2>
    <ul>
      <li>
        <strong>Traffic comes only through the load balancer.</strong> In Google's blueprint, Cloud
        Run accepts requests only from the external Application Load Balancer (<a
          href="https://docs.cloud.google.com/architecture/blueprints/serverless-blueprint"
          rel="noopener"
        >serverless blueprint</a>). Google last updated that page in March 2023, so check it against
        the current settings.
      </li>
      <li>
        <strong>The database is reached at a private address.</strong> Direct VPC egress connects
        Cloud Run to the network of the database (<a
          href="https://docs.cloud.google.com/sql/docs/postgres/connect-run"
          rel="noopener"
        >Cloud SQL from Cloud Run</a>).
      </li>
      <li>
        <strong>The password is in Secret Manager.</strong> The same page recommends it for database
        credentials.
      </li>
      <li>
        <strong>Three copies in production.</strong> Google advises considering at least three
        minimum instances for a service that has to stay available (<a
          href="https://docs.cloud.google.com/run/docs/configuring/min-instances"
          rel="noopener"
        >minimum instances</a>). The number of copies above that is the template's own example, not
        advice.
      </li>
    </ul>

    <h2>What differs from the sources</h2>
    <ul>
      <li>
        Google's three-tier template has separate services for pages and API, and a Redis cache (<a
          href="https://docs.cloud.google.com/application-design-center/docs/three-tier-web-app"
          rel="noopener"
        >three-tier web app</a>). This one has a single app and no cache.
      </li>
      <li>
        The blueprint also has a web application firewall, a shared network and service perimeters.
        The template has none of them.
      </li>
    </ul>

    <h2>What the example files leave out</h2>
    <p>
      The Terraform files create the Cloud Run service and the database. They do not create the load
      balancer, network, secrets or registry, and they let Cloud Run accept <strong>all</strong>
      traffic. To match this design, change <code>ingress</code> to
      <code>INGRESS_TRAFFIC_<wbr>INTERNAL_<wbr>LOAD_BALANCER</code> once the load balancer exists.
      The README beside the files lists the rest.
    </p>

    <h2>What to decide</h2>
    <ul>
      <li>
        The web address and its certificate.
      </li>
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
