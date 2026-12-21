<script setup lang="ts">
// Rule reference, prerendered from app/docs/rules.json: the engine's rule descriptors, written by
// `cascade rules` and kept current by an engine test, so this page never runs the engine.
import type { RuleDescriptor, RuleScope } from '~/engine/protocol'
import { blocksGeneration, blocksPlan, blocksSimulation } from '~/validation/issueRules'
import rules from '~/docs/rules.json'

const SET = rules as { validation: RuleDescriptor[], compatibility: RuleDescriptor[] }

const GROUPS: ReadonlyArray<{ id: string, title: string, intro: string, rules: RuleDescriptor[], compatibility?: true }> = [
  { id: 'design', title: 'Design', intro: 'Structural problems in the architecture itself.', rules: byScope('model') },
  { id: 'simulation', title: 'Simulation inputs', intro: 'Settings a simulation run needs to produce meaningful results.', rules: byScope('simulation') },
  { id: 'generation', title: 'Code generation', intro: 'Names and settings the generated code depends on.', rules: byScope('generation') },
  { id: 'practices', title: 'Recommended practices', intro: 'Patterns whose absence makes a distributed system lose data or fail under load. They are warnings and never block anything.', rules: byScope('practice') },
  { id: 'compatibility', title: 'Compatibility', intro: 'Checks of the chosen libraries, package versions and licenses, run on the Code scaffold page.', rules: SET.compatibility, compatibility: true },
]

function byScope(scope: RuleScope): RuleDescriptor[] {
  return SET.validation.filter(rule => rule.scope === scope)
}

const SEVERITY: Record<RuleDescriptor['severity'], string> = { error: 'Error', warning: 'Warning', info: 'Information' }

function blocks(rule: RuleDescriptor, compatibility: boolean): string {
  const kind = compatibility ? { severity: rule.severity } : rule
  const steps = [blocksPlan(kind) && 'the plan package', blocksSimulation(kind) && 'simulation runs', blocksGeneration(kind) && 'code generation'].filter(Boolean)
  if (steps.length === 0) return 'Blocks nothing'
  return `Blocks ${steps.length > 1 ? `${steps.slice(0, -1).join(', ')} and ${steps.at(-1)}` : steps[0]}`
}
</script>

<template>
  <DocsArticle path="/docs/rules">
    <p>
      Validation runs on every edit and shows its results in Design review on the Design page.
      Compatibility checks run on the optional Code scaffold page. Every issue has a stable code, so you can look it
      up here.
    </p>
    <ul>
      <li><strong>Errors</strong> block the step they concern until they are fixed.</li>
      <li><strong>Warnings</strong> point out likely mistakes or risks and never block anything.</li>
      <li><strong>Information</strong> notes a better choice that is available.</li>
    </ul>
    <section
      v-for="group in GROUPS"
      :key="group.id"
      :aria-labelledby="`rules-${group.id}`"
    >
      <h2 :id="`rules-${group.id}`">
        {{ group.title }}
      </h2>
      <p>{{ group.intro }}</p>
      <dl>
        <template
          v-for="rule in group.rules"
          :key="rule.code"
        >
          <dt :id="rule.code">
            <code>{{ rule.code }}</code> {{ rule.title }}
          </dt>
          <dd>
            {{ SEVERITY[rule.severity] }} · {{ blocks(rule, group.compatibility === true) }}.
            {{ rule.rationale }}
          </dd>
        </template>
      </dl>
    </section>
  </DocsArticle>
</template>
