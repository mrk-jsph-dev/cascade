<template>
  <DocsArticle path="/docs/pattern-build-and-deploy-container">
    <p>
      Each change on <code>main</code> becomes a container image that is tested, scanned and
      deployed to staging on Azure Container Apps. The pipeline is written for a Node.js web app
      that uses npm. The project also has a small cloud page, because a deployment needs to know
      which service it changes.
    </p>

    <h2>Follow a change</h2>
    <ol>
      <li>
        A change reaches <code>main</code>, or someone starts the pipeline by hand.
      </li>
      <li>
        Test installs the dependencies and runs the tests.
      </li>
      <li>
        Build image builds the image, scans it, signs in to Azure and pushes it to Container
        Registry.
      </li>
      <li>
        Deploy to Staging gives the container app that image.
      </li>
      <li>
        Check staging tries the app's main functions.
      </li>
    </ol>

    <h2>Why it is built this way</h2>
    <ul>
      <li>
        <strong>One image, built once.</strong> The AWS reference says to build an artifact once and
        never rebuild it for a later stage (<a
          href="https://aws-samples.github.io/aws-deployment-pipeline-reference-architecture/application-pipeline/"
          rel="noopener"
        >deployment pipeline reference</a>).
      </li>
      <li>
        <strong>The scan comes before the push.</strong> Microsoft's guide asks for every scan to
        pass before a release goes on (<a
          href="https://learn.microsoft.com/en-us/azure/architecture/microservices/ci-cd"
          rel="noopener"
        >CI/CD for microservices</a>).
      </li>
      <li>
        <strong>No stored password.</strong> The pipeline signs in to Azure with a token that is
        valid for one job (<a
          href="https://docs.github.com/en/actions/concepts/security/openid-connect"
          rel="noopener"
        >OpenID Connect</a>).
      </li>
      <li>
        <strong>Staging, then a check.</strong> Microsoft advises a staging environment that mirrors
        production, and health checks for a deployment (<a
          href="https://learn.microsoft.com/en-us/azure/well-architected/operational-excellence/safe-deployments"
          rel="noopener"
        >safe deployments</a>).
      </li>
    </ul>

    <h2>What differs from the sources</h2>
    <ul>
      <li>
        The AWS reference signs images and has more kinds of tests, such as acceptance, performance
        and security tests of the running app.
      </li>
      <li>
        This template stops at staging. <NuxtLink to="/docs/pattern-tagged-release">Tagged
          release</NuxtLink> goes on to production.
      </li>
    </ul>

    <h2>Before you use it</h2>
    <ul>
      <li>
        <strong>Write the smoke test.</strong> Cascade cannot write the smoke test for you, because
        it depends on your app. The example workflow stops there with an error until you write it.
        That is on purpose: a missing check should not look like one that passed.
      </li>
      <li>
        Create the container app, the registry and the sign-in for the pipeline first. The pipeline
        only changes the image of an app that already runs.
      </li>
      <li>
        The scan fails when it finds any known vulnerability. Decide how you handle one that has no
        fix yet.
      </li>
      <li>
        The commands expect <code>package.json</code> with a test script and
        <code>package-lock.json</code> in the repository's root folder. The image needs a
        Dockerfile.
      </li>
      <li>
        These steps have not been run against a cloud account.
      </li>
    </ul>
  </DocsArticle>
</template>
