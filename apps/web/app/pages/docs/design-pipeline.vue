<template>
  <DocsArticle path="/docs/design-pipeline">
    <p>
      A pipeline design shows how a change is built, tested and deployed, and what starts it. It
      works on its own, or beside a cloud design or an architecture in the same project.
    </p>

    <h2>The steps</h2>
    <ol>
      <li>
        <strong>Start.</strong> On Projects, choose New project, then Pipeline. You can also start
        from a <NuxtLink to="/templates?design=pipeline">template</NuxtLink>. In a project that is
        already open, add the pipeline page from the project menu.
      </li>
      <li>
        <strong>Place stages.</strong> Let Cascade suggest them, or add your own. An arrow means
        that a stage waits for the one before it. Stages without an arrow between them can run at
        the same time.
      </li>
      <li>
        <strong>Add steps.</strong> Choose from a list of common practices, each with a source, or
        write your own command.
      </li>
      <li>
        <strong>Choose what starts it.</strong> A proposed change, an updated branch, a new tag, a
        schedule or a person. Each stage can run for some of these only, and can also run after a
        failure.
      </li>
      <li>
        <strong>Review, then generate the plan.</strong> Pipeline review lists what is missing or
        risky.
      </li>
    </ol>
    <p>
      A page can leave out some stages. They stay in the plan, and the page's Details names them and
      can show them again.
    </p>

    <h2>What is checked</h2>
    <p>
      Stages that never run, deployments that do not wait for a test, proposed changes that are
      deployed, images that nobody scans, and production without an earlier environment or a check
      afterwards. <NuxtLink to="/docs/rules">Validation rules</NuxtLink> has every check with its
      source.
    </p>

    <h2>What the plan contains</h2>
    <ul>
      <li>
        <code>pipeline.md</code>: the triggers, stages and steps, with a source for each practice.
      </li>
      <li>
        <code>environments.md</code>, when the design has environments.
      </li>
      <li>
        A diagram of the pipeline page, <code>design.json</code>, which you can import again, and
        <code>PLAN-PROMPT.md</code>.
      </li>
      <li>
        If you choose it: a workflow file for GitHub Actions.
      </li>
    </ul>

    <h2>Before you use the workflow file</h2>
    <ul>
      <li>
        Cascade cannot write every step. The list marks those it cannot, and the workflow stops at
        them with an error until you write them.
      </li>
      <li>
        A step that deploys needs a cloud service in the same project, so add a small cloud page for
        it.
      </li>
      <li>
        The file does not run Terraform, and its deployment steps have not been run against a cloud
        account.
      </li>
    </ul>
  </DocsArticle>
</template>
