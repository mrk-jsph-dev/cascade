<template>
  <DocsArticle path="/docs/design-architecture">
    <p>
      An architecture shows the parts of a system and how they work together. Use it when the
      question is what to build. You can add a cloud or a pipeline to the same project later, or
      never.
    </p>

    <h2>The steps</h2>
    <ol>
      <li>
        <strong>Start.</strong> On Projects, choose New project, then Architecture. You can also
        start from a <NuxtLink to="/templates?design=architecture">template</NuxtLink>. A project is
        saved in this browser when you add the first component.
      </li>
      <li>
        <strong>Place and connect components.</strong> Choose one from the toolbar, or press
        <kbd>/</kbd>. Draw a connection from one component to another. Pairs without a typed
        connection can be recorded as a draft.
      </li>
      <li>
        <strong>Add what you know.</strong> Select a component to describe what it does and choose
        its technologies. Patterns, quality requirements and decisions can apply to one component or
        to the whole system. All of this is optional.
      </li>
      <li>
        <strong>Review.</strong> Architecture review lists errors, warnings and open decisions, many
        with a one-step fix.
      </li>
      <li>
        <strong>Generate the plan.</strong> Give it to your coding agent together with your business
        requirements.
      </li>
    </ol>

    <h2>What is checked</h2>
    <p>
      Missing or contradicting settings, such as an operation without a route, and patterns that can
      lose data or overload a system. Each check, its reason and its source are on <NuxtLink
        to="/docs/rules"
      >Validation rules</NuxtLink>.
    </p>

    <h2>What the plan contains</h2>
    <ul>
      <li>
        <code>technical-design.md</code>: components, connections and technologies.
      </li>
      <li>
        <code>non-functional-requirements.md</code>, <code>engineering-patterns.md</code> and
        <code>verification-criteria.md</code>, when the design has them.
      </li>
      <li>
        <code>open-decisions.md</code>: what nobody has decided yet.
      </li>
      <li>
        A diagram of each architecture page, <code>architecture.json</code> and
        <code>PLAN-PROMPT.md</code>, which asks the agent to plan first and wait for your approval.
      </li>
    </ul>

    <h2>Simulation</h2>
    <p>
      An architecture can also be simulated. That is optional and changes nothing in the plan.
      <NuxtLink to="/docs/simulation-model">How the simulation models a system</NuxtLink> explains
      what the results mean.
    </p>
  </DocsArticle>
</template>
