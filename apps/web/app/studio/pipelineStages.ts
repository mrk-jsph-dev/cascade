// How pipeline stages are named and drawn. The engine does the same for the plan package
// (Cascade.Planning Labels/StageCard), and the exported diagrams are compared with the canvas.
import type { CascadeDocument, ColorToken, PipelineStage, PipelineStep } from '@cascade/model'
import {
  Activity, Bell, Box, Check, Cloud, Code, Database, FlaskConical, Gauge, Hammer, KeyRound, List, ListChecks, Lock, Pencil, Rocket, Settings, ShieldCheck, Split, Tag, Terminal, Undo2, Upload, UserCheck,
} from '@lucide/vue'
import type { Component } from 'vue'
import type { CatalogBundle, PipelinePractice } from '~/engine/catalog'
import { STAGE_CONDITION_LABEL, stepLabel } from './deliveryLabels'
import { findNode } from './documentEdits'

export const STAGE_ICON: Record<PipelineStage['kind'], Component> = {
  build: Hammer,
  test: FlaskConical,
  scan: ShieldCheck,
  deploy: Rocket,
  custom: ListChecks,
}

export const STAGE_COLOR: Record<PipelineStage['kind'], ColorToken> = {
  build: 'blue',
  test: 'green',
  scan: 'violet',
  deploy: 'amber',
  custom: 'slate',
}

const PRACTICE_ICON: Readonly<Record<string, Component>> = {
  activity: Activity, bell: Bell, box: Box, check: Check, cloud: Cloud, code: Code, database: Database, flask: FlaskConical, gauge: Gauge, hammer: Hammer,
  key: KeyRound, list: List, lock: Lock, pencil: Pencil, person: UserCheck, rocket: Rocket, settings: Settings, shield: ShieldCheck, split: Split,
  tag: Tag, terminal: Terminal, undo: Undo2, upload: Upload,
}

export const practiceGlyph = (icon: string | undefined): Component => (icon === undefined ? undefined : PRACTICE_ICON[icon]) ?? ListChecks

export function findStage(doc: CascadeDocument, id: string): PipelineStage | undefined {
  return doc.design.delivery.pipeline.stages.find(s => s.id === id)
}

export function findPractice(catalog: CatalogBundle | null, id: string): PipelinePractice | undefined {
  return catalog?.pipeline.practices.find(p => p.id === id)
}

/** The second line of a stage's card: when it runs, where it deploys, and how many steps it has. */
export function stageSubtitle(doc: CascadeDocument, stage: PipelineStage): string {
  const condition = stage.runWhen && STAGE_CONDITION_LABEL[stage.runWhen]
  const environment = doc.design.delivery.environments.find(e => e.id === stage.environmentId)?.name
  const count = stage.steps.length
  return [condition, environment, count === 0 ? 'No steps yet' : count === 1 ? '1 step' : `${count} steps`].filter(Boolean).join(' · ')
}

/** A step by the user's name for it, else by what it does and for which component. */
export function stepTitle(doc: CascadeDocument, step: PipelineStep, catalog: CatalogBundle | null): string {
  if (step.name !== undefined) return step.name
  const component = step.nodeId === undefined ? undefined : findNode(doc, step.nodeId)?.name
  return component === undefined ? stepLabel(step, catalog) : `${stepLabel(step, catalog)}: ${component}`
}

/**
 * Whether the design's platform has a file, and which practices that file can include. Undefined
 * when no file is written, because the platform is one in the user's own words or is left open.
 */
export function exportedPractices(doc: CascadeDocument, catalog: CatalogBundle | null): ReadonlySet<string> | undefined {
  const { platform } = doc.design.delivery.pipeline
  const support = catalog?.pipelineExports.find(e => e.platform === platform)
  return support && new Set(support.practices)
}
