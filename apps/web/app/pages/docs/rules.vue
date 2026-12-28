<script setup lang="ts">
// Rule reference, prerendered from app/docs/rules.json: the engine's rule descriptors, written by
// `cascade rules` and kept current by an engine test, so this page never runs the engine.
import type { RuleDescriptor, RuleScope } from '~/engine/protocol'
import { blocksPlan, blocksSimulation } from '~/validation/issueRules'
import rules from '~/docs/rules.json'

const SET = rules as { validation: RuleDescriptor[] }

const GROUPS: ReadonlyArray<{ id: string, title: string, intro: string, rules: RuleDescriptor[] }> = [
  { id: 'design', title: 'Architecture and general', intro: 'Structural problems in the architecture, and problems that any design can have.', rules: byScope('model').filter(rule => !delivery(rule)) },
  { id: 'cloud', title: 'Cloud', intro: 'What a cloud design leaves out or contradicts. None of these checks looks at a cloud account.', rules: SET.validation.filter(rule => rule.area === 'cloud') },
  { id: 'pipeline', title: 'Pipeline', intro: 'Stages, their order and what they deploy. Cascade does not run the pipeline.', rules: SET.validation.filter(rule => rule.area === 'pipeline') },
  { id: 'simulation', title: 'Simulation inputs', intro: 'Settings a simulation run needs to produce meaningful results.', rules: byScope('simulation') },
  { id: 'practices', title: 'Recommended practices', intro: 'Patterns whose absence makes a distributed system lose data or fail under load. They are warnings and never block anything.', rules: byScope('practice') },
]

function delivery(rule: RuleDescriptor): boolean {
  return rule.area === 'cloud' || rule.area === 'pipeline'
}

function byScope(scope: RuleScope): RuleDescriptor[] {
  return SET.validation.filter(rule => rule.scope === scope)
}

/** The site a source is on, as the link's text. */
const host = (url: string) => new URL(url).hostname

const SEVERITY: Record<RuleDescriptor['severity'], string> = { error: 'Error', warning: 'Warning', info: 'Information' }

function blocks(rule: RuleDescriptor): string {
  const steps = [blocksPlan(rule) && 'the plan package', blocksSimulation(rule) && 'simulation runs'].filter(Boolean)
  if (steps.length === 0) return 'Blocks nothing'
  return `Blocks ${steps.length > 1 ? `${steps.slice(0, -1).join(', ')} and ${steps.at(-1)}` : steps[0]}`
}
</script>

<template>
  <DocsArticle path="/docs/rules">
    <p>
      Validation runs on every edit and shows its results in the review of the design they concern: Architecture, Cloud or Pipeline review.
      Every issue has a stable code, so you can look it up here.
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
            {{ SEVERITY[rule.severity] }} · {{ blocks(rule) }}.
            {{ rule.rationale }}
            <template v-if="rule.sources?.length">
              Source, read {{ rule.verifiedOn }}:
              <template
                v-for="(url, index) in rule.sources"
                :key="url"
              >
                {{ index > 0 ? ', ' : '' }}<a :href="url">{{ host(url) }}</a>
              </template>.
            </template>
          </dd>
        </template>
      </dl>
    </section>
  </DocsArticle>
</template>
