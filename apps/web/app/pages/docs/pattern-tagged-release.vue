<template>
  <DocsArticle path="/docs/pattern-tagged-release">
    <p>
      A version tag such as <code>v1.4.0</code> starts a release. One image goes to staging, is
      checked, and goes to production once a person approves. The pipeline is written for a Node.js
      web app on Azure Container Apps. The cloud services it uses are on the same canvas, because a deployment
      needs to know which service it changes.
    </p>

    <h2>Follow a release</h2>
    <ol>
      <li>
        Someone adds a tag that starts with <code>v</code>.
      </li>
      <li>
        The tests run, then the image is built, scanned and pushed.
      </li>
      <li>
        The image goes to staging, and Check staging tries the main functions.
      </li>
      <li>
        A person approves, and the same image goes to production.
      </li>
      <li>
        Check production tries it again. If the deployment or this check fails, Roll back starts.
      </li>
    </ol>

    <h2>Why it is built this way</h2>
    <ul>
      <li>
        <strong>The same image everywhere.</strong> The AWS reference says to build an artifact once
        and deploy that one to each environment (<a
          href="https://aws-samples.github.io/aws-deployment-pipeline-reference-architecture/application-pipeline/"
          rel="noopener"
        >deployment pipeline reference</a>).
      </li>
      <li>
        <strong>A person approves production.</strong> The same reference asks for human approval
        before a deployment to production.
      </li>
      <li>
        <strong>A check after each deployment.</strong> Microsoft advises health checks during a
        deployment, and names rolling back and rolling forward as ways to recover (<a
          href="https://learn.microsoft.com/en-us/azure/well-architected/operational-excellence/safe-deployments"
          rel="noopener"
        >safe deployments</a>).
      </li>
      <li>
        <strong>Roll back reacts only to production.</strong> It starts when the production
        deployment or its check fails, not when a test or staging does.
      </li>
    </ul>

    <h2>What differs from the sources</h2>
    <ul>
      <li>
        The AWS reference deploys to production in waves, and rolls back by itself when error limits
        are passed. Here all of production changes at once.
      </li>
      <li>
        Microsoft measures the time between the steps of a rollout in hours or days. This template
        has no waiting time.
      </li>
    </ul>

    <h2>Before you use it</h2>
    <ul>
      <li>
        <strong>Write three steps.</strong> Cascade cannot write the two smoke tests and the
        rollback for you, because they depend on your app. The example workflow stops there with an
        error until you write them. That is on purpose: a missing check should not look like one
        that passed. Until Check staging is written, no release reaches production.
      </li>
      <li>
        <strong>Check that approvals work on your plan.</strong> In a private repository, required
        reviewers need GitHub Enterprise (<a
          href="https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments"
          rel="noopener"
        >deployments and environments</a>).
      </li>
      <li>
        <strong>A rollback can wait for approval too.</strong> It uses the production environment,
        so the same reviewers are asked. Decide whether that is what you want.
      </li>
      <li>
        <strong>Release one version at a time.</strong> A run does not wait for the check or the
        rollback of another run, so a newer version could reach production while an older one is
        rolled back.
      </li>
      <li>
        Create the container app for each environment, the registry and the sign-in for the pipeline
        first.
      </li>
      <li>
        Database changes are not part of this pipeline. A rollback returns the app, not its data.
      </li>
      <li>
        These steps have not been run against a cloud account.
      </li>
    </ul>
  </DocsArticle>
</template>
