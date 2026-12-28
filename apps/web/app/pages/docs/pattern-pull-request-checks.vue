<template>
  <DocsArticle path="/docs/pattern-pull-request-checks">
    <p>
      Each pull request to <code>main</code> is built, tested and scanned before anyone merges it.
      The pipeline deploys nothing and needs no cloud. It is written for a Node.js project that uses
      npm.
    </p>

    <h2>Follow a pull request</h2>
    <ol>
      <li>
        Someone opens or updates a pull request.
      </li>
      <li>
        Build installs the dependencies and builds the project.
      </li>
      <li>
        Test and Scan start at the same time once Build succeeds.
      </li>
      <li>
        Scan looks for secrets in the code and for dependencies with known vulnerabilities.
      </li>
    </ol>

    <h2>Why it is built this way</h2>
    <ul>
      <li>
        <strong>Build, then test.</strong> GitHub's Node.js guide uses the same steps: get the code,
        set up Node.js, <code>npm ci</code>, build, test (<a
          href="https://docs.github.com/en/actions/tutorials/build-and-test-code/nodejs"
          rel="noopener"
        >Node.js on GitHub Actions</a>). Running tests and scans side by side is the template's own
        choice.
      </li>
      <li>
        <strong>Secrets and dependencies are checked.</strong> The AWS reference pipeline checks
        both in its build stage, and fails the build when it finds a secret (<a
          href="https://aws-samples.github.io/aws-deployment-pipeline-reference-architecture/application-pipeline/"
          rel="noopener"
        >deployment pipeline reference</a>).
      </li>
      <li>
        <strong>Nothing here needs a secret.</strong> GitHub gives a pull request from a fork no
        secrets and a token that can only read (<a
          href="https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows"
          rel="noopener"
        >pull request events</a>).
      </li>
    </ul>

    <h2>What differs from the sources</h2>
    <ul>
      <li>
        The AWS reference runs these checks on the main branch, after a change is merged. It also
        has code quality checks and static security analysis.
      </li>
      <li>
        It lists every dependency in a software bill of materials. You can add that step to a
        pipeline that builds an image.
      </li>
    </ul>

    <h2>Before you use it</h2>
    <ul>
      <li>
        Every step can be written, so the example workflow has no gaps. The commands expect
        <code>package.json</code> with a test script and <code>package-lock.json</code> in the
        repository's root folder.
      </li>
      <li>
        A failed check stops a merge only when the branch requires it. Set that in the repository
        (<a
          href="https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/about-status-checks"
          rel="noopener"
        >status checks</a>).
      </li>
    </ul>
  </DocsArticle>
</template>
