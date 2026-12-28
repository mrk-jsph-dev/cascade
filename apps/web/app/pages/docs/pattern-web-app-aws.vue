<template>
  <DocsArticle path="/docs/pattern-web-app-aws">
    <p>
      A web app runs in Amazon ECS on Fargate behind a load balancer and keeps its data in
      PostgreSQL. This is a cloud design: it says which services the system uses, not how the code
      is built. It is based on the AWS pages below. None of them describes exactly this design.
    </p>

    <h2>Follow a request</h2>
    <ol>
      <li>
        The Application Load Balancer receives the request and sends it to a running copy of the web
        app.
      </li>
      <li>
        The web app reads and writes its data in Amazon RDS for PostgreSQL.
      </li>
      <li>
        Its container gets the database password from Secrets Manager.
      </li>
      <li>
        ECS gets the app's image from Elastic Container Registry, and CloudWatch collects logs and
        metrics.
      </li>
    </ol>

    <h2>Why it is built this way</h2>
    <ul>
      <li>
        <strong>A load balancer in front.</strong> AWS recommends an Application Load Balancer for
        ECS services that answer web requests (<a
          href="https://docs.aws.amazon.com/AmazonECS/latest/developerguide/service-load-balancing.html"
          rel="noopener"
        >load balancing for ECS</a>).
      </li>
      <li>
        <strong>The app runs in private subnets.</strong> The internet cannot reach a private
        subnet. To reach the internet from it, the app needs a NAT gateway, which AWS charges for
        (<a
          href="https://docs.aws.amazon.com/AmazonECS/latest/developerguide/networking-outbound.html"
          rel="noopener"
        >ECS and the internet</a>).
      </li>
      <li>
        <strong>The database is not public.</strong> AWS's example puts it in a private subnet, and
        its subnet group covers at least two Availability Zones (<a
          href="https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_VPC.WorkingWithRDSInstanceinaVPC.html"
          rel="noopener"
        >RDS in a VPC</a>).
      </li>
      <li>
        <strong>Two copies in production.</strong> AWS recommends running a service across several
        Availability Zones, with at least one task in each (<a
          href="https://docs.aws.amazon.com/AmazonECS/latest/developerguide/service-rebalancing.html"
          rel="noopener"
        >spreading tasks over zones</a>). It gives no fixed number: two copies for two zones is this
        template's choice, and so is the upper limit.
      </li>
      <li>
        <strong>The password is in Secrets Manager.</strong> AWS advises keeping database
        credentials there, and ECS can pass them to the container (<a
          href="https://docs.aws.amazon.com/AmazonECS/latest/developerguide/specifying-sensitive-data.html"
          rel="noopener"
        >sensitive data in ECS</a>).
      </li>
    </ul>

    <h2>What differs from the sources</h2>
    <ul>
      <li>
        AWS's guidance for a scalable web application uses the same load balancer, ECS on Fargate,
        registry and CloudWatch, but keeps its data in DynamoDB. It also has Route 53, CloudFront,
        S3, API Gateway and Cognito (<a
          href="https://docs.aws.amazon.com/solutions/building-a-containerized-and-scalable-web-application-on-aws/"
          rel="noopener"
        >AWS guidance</a>). The template leaves those out.
      </li>
    </ul>

    <h2>What the example files leave out</h2>
    <p>
      The Terraform files create the web app, its load balancer and the database. They also create a
      CloudWatch log group. They do not create the VPC, the secret or the registry, and the database
      accepts no traffic until you add a rule for the web app. The README beside the files lists the
      rest.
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
        When to add copies. The design has a lowest and a highest number, but no rule for moving
        between them.
      </li>
      <li>
        How long backups are kept, and who can restore them.
      </li>
    </ul>
  </DocsArticle>
</template>
