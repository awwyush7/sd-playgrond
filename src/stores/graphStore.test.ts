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

// Small drawings of the examples for the home page, which does not load the editor
test('the stored shapes of the examples match the examples', async () => {
  const rows = TEMPLATES.map(({ id }) => {
    loadTemplate(id)
    const { nodes, edges } = store()
    const shape = {
      nodes: nodes.map(n => [n.position.x, n.position.y]),
      edges: edges.map(e => [e.source, e.target].map(end => nodes.findIndex(n => n.id === end))),
    }
    return `  "${id}": ${JSON.stringify(shape)}`
  })
  await expect(`{\n${rows.join(',\n')}\n}\n`).toMatchFileSnapshot('../data/templateShapes.json')
})

describe('shared links', () => {
  const pack = (value: unknown) => LZString.compressToEncodedURIComponent(JSON.stringify(value))
  const route = { id: 'r', method: 'GET', path: '/', rps: 1e9 }
  const client = { id: 'c', type: 'client', position: { x: 0, y: 0 }, data: { nodeType: 'client', label: 'C', status: 'idle', config: { nodeType: 'client', routes: [route] } } }
  const withRoute = (change: object) => ({ ...client, data: { ...client.data, config: { nodeType: 'client', routes: [{ ...route, ...change }] } } })

  test.each(DRILLS)('every setting of $id survives a round trip', ({ graph }) => {
    expect(deserializeGraph(serializeGraph(graph.nodes, graph.edges))).toEqual(graph)
  })

  test.each([
    ['cut off', pack({ nodes: [client], edges: [] }).slice(0, 40)],
    ['not a graph', pack([1, 2])],
    ['an unknown kind of node', pack({ nodes: [{ ...client, data: { ...client.data, nodeType: 'nuke' } }], edges: [] })],
    ['a node without a position', pack({ nodes: [{ ...client, position: null }], edges: [] })],
    ['a broken edge', pack({ nodes: [client], edges: [{ id: 1 }] })],
    ['an object where text belongs', pack({ nodes: [withRoute({ path: { a: 1 } })], edges: [] })],
    ['text where a number belongs', pack({ nodes: [withRoute({ rps: 'many' })], edges: [] })],
    ['far too many routes', pack({ nodes: [{ ...client, data: { ...client.data, config: { nodeType: 'client', routes: Array(2000).fill(route) } } }], edges: [] })],
    ['the same node twice', pack({ nodes: [client, client], edges: [] })],
    ['null inside a list', pack({ nodes: [null], edges: [] })],
  ])('a link that is %s is refused and leaves the canvas alone', (_, param) => {
    store().addNode('cache', { x: 0, y: 0 })
    expect(store().loadFromURL(param)).toBe(false)
    expect(labels()).toEqual(['Cache'])
  })

  test('a link cannot ask for an absurd amount of traffic, however it is written', () => {
    const noType = { ...client, data: { ...client.data, config: { routes: [route] } } }
    const second = { ...client, id: 'c2' }
    const { nodes } = deserializeGraph(pack({ nodes: [noType, second], edges: [] }))
    const total = nodes.reduce((sum, n) => sum + (n.data.config.nodeType === 'client' ? n.data.config.routes[0].rps : 0), 0)
    expect(total).toBeLessThanOrEqual(2000)
  })

  test('fields we do not know never reach the canvas', () => {
    const hostile = { ...client, style: { backgroundImage: 'url(https://example.com)' }, className: 'x', domAttributes: {}, data: { ...client.data, extra: 1 } }
    const { nodes: [node] } = deserializeGraph(pack({ nodes: [hostile], edges: [] }))
    expect(Object.keys(node).sort()).toEqual(['data', 'id', 'position', 'type'])
    expect(Object.keys(node.data).sort()).toEqual(['config', 'label', 'nodeType', 'status'])
  })

  test('links from older versions still open', () => {
    const old = { ...client, data: { ...client.data, config: { nodeType: 'client', rps: 12, method: 'POST', path: '/a' } } }
    const weights = { ...client, data: { ...client.data, config: { nodeType: 'client', rps: 10, routes: [{ id: 'x', method: 'GET', path: '/b', weight: 1 }] } } }
    expect(deserializeGraph(pack({ nodes: [old], edges: [] })).nodes[0].data.config).toMatchObject({ routes: [{ method: 'POST', path: '/a', rps: 12 }] })
    expect(deserializeGraph(pack({ nodes: [weights], edges: [] })).nodes[0].data.config).toMatchObject({ routes: [{ path: '/b', rps: 10 }] })
  })

  test.each(TEMPLATES)('the $name example survives a round trip', ({ id }) => {
    loadTemplate(id)
    const { nodes, edges } = store()
    const copy = deserializeGraph(serializeGraph(nodes, edges))
    expect(copy.nodes.map(n => n.data)).toEqual(nodes.map(n => n.data))
    expect(copy.edges.map(e => [e.source, e.target])).toEqual(edges.map(e => [e.source, e.target]))
  })
})

describe('network delay on a link', () => {
  const pack = (value: unknown) => LZString.compressToEncodedURIComponent(JSON.stringify(value))
  const two = () => {
    const a = store().addNode('service', { x: 0, y: 0 })
    const b = store().addNode('database', { x: 200, y: 0 })
    store().onConnect({ source: a, target: b, sourceHandle: null, targetHandle: null })
    return store().edges[0].id
  }

  test('can be set, undone and taken off again', async () => {
    const id = two()
    await nextStep()
    store().setEdgeDelay(id, 40)
    expect(store().edges[0].data).toEqual({ delayMs: 40 })
    await nextStep()
    store().undo()
    expect(store().edges[0].data?.delayMs).toBeUndefined()
    store().redo()
    store().setEdgeDelay(id, 0)
    expect(store().edges[0].data).toEqual({})
  })

  test('survives a shared link, and a link without one stays as short as before', () => {
    const id = two()
    const plain = serializeGraph(store().nodes, store().edges)
    store().setEdgeDelay(id, 25)
    const copy = deserializeGraph(serializeGraph(store().nodes, store().edges))
    expect(copy.edges[0].data).toEqual({ delayMs: 25 })
    expect(deserializeGraph(plain).edges[0].data).toBeUndefined()
    expect(JSON.stringify(deserializeGraph(plain).edges)).not.toContain('delayMs')
  })

  test('from a link is kept within limits, and anything else on the link is dropped', () => {
    const base = { id: 'e', source: 'a', target: 'b' }
    const read = (data: unknown) => deserializeGraph(pack({ nodes: [], edges: [{ ...base, data }] })).edges[0]
    expect(read({ delayMs: 1e9 }).data).toEqual({ delayMs: 10_000 })
    expect(read({ delayMs: -5 }).data).toBeUndefined()
    expect(read({ delayMs: 30, label: 'x', style: {} }).data).toEqual({ delayMs: 30 })
    expect(() => read({ delayMs: 'slow' })).toThrow()
    expect(() => read('fast')).toThrow()
  })
})

test('how a service calls its dependencies survives a shared link, and nonsense is refused', () => {
  const pack = (value: unknown) => LZString.compressToEncodedURIComponent(JSON.stringify(value))
  const service = (callOrder: unknown) => ({ id: 's', type: 'service', position: { x: 0, y: 0 }, data: { nodeType: 'service', label: 'S', status: 'idle', config: { nodeType: 'service', latencyMs: 10, errorRate: 0, callOrder } } })
  const read = (callOrder: unknown) => deserializeGraph(pack({ nodes: [service(callOrder)], edges: [] })).nodes[0].data.config as ServiceConfig
  expect(read('parallel').callOrder).toBe('parallel')
  expect(read(undefined).callOrder).toBeUndefined()
  expect(() => read('whenever')).toThrow()
})

test('a link the service can do without survives a shared link, and nonsense is refused', () => {
  const pack = (value: unknown) => LZString.compressToEncodedURIComponent(JSON.stringify(value))
  const read = (data: unknown) => deserializeGraph(pack({ nodes: [], edges: [{ id: 'e', source: 'a', target: 'b', data }] })).edges[0]
  expect(read({ onFailure: 'continue', delayMs: 5 }).data).toEqual({ onFailure: 'continue', delayMs: 5 })
  expect(read({ onFailure: 'error' }).data).toBeUndefined()
  expect(() => read({ onFailure: 'maybe' })).toThrow()
  const edge = { id: 'e', source: 'a', target: 'b', type: 'default', data: { onFailure: 'continue' as const } }
  expect(deserializeGraph(serializeGraph([], [edge])).edges[0].data).toEqual({ onFailure: 'continue' })
})
