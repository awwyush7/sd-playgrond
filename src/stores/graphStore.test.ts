import { beforeEach, describe, expect, test } from 'vitest'
import LZString from 'lz-string'
import { useGraphStore } from './graphStore'
import { loadTemplate } from '../utils/templates'
import { deserializeGraph, serializeGraph } from '../utils/urlShare'
import { TEMPLATES } from '../data/templateList'
import { DRILLS } from '../drills'
import type { ServiceConfig } from '../types'

const store = () => useGraphStore.getState()
const nextStep = () => new Promise(resolve => setTimeout(resolve, 1))
const labels = () => store().nodes.map(n => n.data.label)

beforeEach(async () => {
  store().setRecording(false)
  store().resetGraph()
  store().setRecording(true)
  await nextStep()
})

describe('undo', () => {
  test('goes back one action at a time, and forward again', async () => {
    store().addNode('service', { x: 0, y: 0 })
    await nextStep()
    store().addNode('database', { x: 0, y: 0 })
    await nextStep()
    store().undo()
    expect(labels()).toEqual(['Service'])
    store().undo()
    expect(labels()).toEqual([])
    store().redo()
    store().redo()
    expect(labels()).toEqual(['Service', 'Database'])
  })

  test('a template is a single step, and undoing it brings the old canvas back', async () => {
    store().addNode('cache', { x: 0, y: 0 })
    await nextStep()
    loadTemplate('load-balanced')
    await nextStep()
    expect(store().nodes).toHaveLength(7)
    store().undo()
    expect(labels()).toEqual(['Cache'])
  })

  test('a new action clears the redo steps', async () => {
    store().addNode('cache', { x: 0, y: 0 })
    await nextStep()
    store().undo()
    store().addNode('database', { x: 0, y: 0 })
    store().redo()
    expect(labels()).toEqual(['Database'])
  })

  test('settings can be undone', async () => {
    const id = store().addNode('service', { x: 0, y: 0 })
    await nextStep()
    store().updateNodeConfig(id, { nodeType: 'service', latencyMs: 999, errorRate: 0 })
    await nextStep()
    store().undo()
    expect((store().nodes[0].data.config as ServiceConfig).latencyMs).toBe(50)
  })

  test('nothing is recorded outside the builder', () => {
    store().setRecording(false)
    store().addNode('service', { x: 0, y: 0 })
    expect(store().past).toEqual([])
  })
})

describe('templates', () => {
  test.each(TEMPLATES)('$name is valid, and its gateway has a rule for every kind of request', async ({ id }) => {
    loadTemplate(id)
    const { nodes, validationErrors } = store()
    expect(nodes.length).toBeGreaterThan(0)
    expect(validationErrors.filter(e => e.type === 'error')).toEqual([])
    const configs = nodes.map(n => n.data.config)
    const rules = configs.flatMap(c => (c.nodeType === 'gateway' ? c.rules : []))
    for (const route of configs.flatMap(c => (c.nodeType === 'client' ? c.routes : []))) {
      expect(rules.some(r => r.method === route.method && route.path.startsWith(r.pathPrefix)), `${route.method} ${route.path}`).toBe(true)
    }
  })
})

describe('shared links', () => {
  const pack = (value: unknown) => LZString.compressToEncodedURIComponent(JSON.stringify(value))
  const client = { id: 'c', type: 'client', position: { x: 0, y: 0 }, data: { nodeType: 'client', label: 'C', status: 'idle', config: { nodeType: 'client', routes: [{ id: 'r', method: 'GET', path: '/', rps: 1e9 }] } } }

  test.each(DRILLS)('every setting of $id survives a round trip', ({ graph }) => {
    expect(deserializeGraph(serializeGraph(graph.nodes, graph.edges))).toEqual(graph)
  })

  test.each([
    ['cut off', pack({ nodes: [client], edges: [] }).slice(0, 40)],
    ['not a graph', pack([1, 2])],
    ['an unknown kind of node', pack({ nodes: [{ ...client, data: { ...client.data, nodeType: 'nuke' } }], edges: [] })],
    ['a node without a position', pack({ nodes: [{ ...client, position: null }], edges: [] })],
    ['a broken edge', pack({ nodes: [client], edges: [{ id: 1 }] })],
  ])('a link that is %s is refused and leaves the canvas alone', (_, param) => {
    store().addNode('cache', { x: 0, y: 0 })
    expect(store().loadFromURL(param)).toBe(false)
    expect(labels()).toEqual(['Cache'])
  })

  test('a link cannot ask for an absurd amount of traffic', () => {
    const { nodes } = deserializeGraph(pack({ nodes: [client], edges: [] }))
    expect(nodes[0].data.config).toMatchObject({ routes: [{ rps: 1000 }] })
  })
})
