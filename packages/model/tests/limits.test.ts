import { describe, expect, it } from 'vitest'
import schema from '../schema/cascade.schema.json'
import { MAX_CLOUD_CONNECTIONS, MAX_CONTRACTS, MAX_EDGES, MAX_GROUPS, MAX_NODES, MAX_SCENARIOS, MAX_SERVICES, MAX_STAGES, MAX_STEPS } from '../src'

describe('limits', () => {
  it('match the schema maxItems', () => {
    expect(schema.properties.nodes.maxItems).toBe(MAX_NODES)
    expect(schema.properties.edges.maxItems).toBe(MAX_EDGES)
    expect(schema.properties.groups.maxItems).toBe(MAX_GROUPS)
    expect(schema.properties.contracts.maxItems).toBe(MAX_CONTRACTS)
    expect(schema.$defs.Simulation.properties.scenarios.maxItems).toBe(MAX_SCENARIOS)
    expect(schema.$defs.Layout.properties.nodes.maxItems).toBe(MAX_NODES)
    expect(schema.$defs.Delivery.properties.services.maxItems).toBe(MAX_SERVICES)
    expect(schema.$defs.Layout.properties.services.maxItems).toBe(MAX_SERVICES)
    expect(schema.$defs.Delivery.properties.connections.maxItems).toBe(MAX_CLOUD_CONNECTIONS)
    expect(schema.$defs.PipelineDesign.properties.stages.maxItems).toBe(MAX_STAGES)
    expect(schema.$defs.Layout.properties.stages.maxItems).toBe(MAX_STAGES)
    expect(schema.$defs.PipelineStage.properties.steps.maxItems).toBe(MAX_STEPS)
  })
})
