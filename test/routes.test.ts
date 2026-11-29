/**
 * Route handler tests.
 *
 * These drive `runResponse` and `healthResponse` the way the connection carrier
 * would, with a fake `ctx`, to prove the wiring between the panel and the model
 * is sound: a ready route streams, a broken one fails with a code instead of
 * hanging, and a disabled row refuses instead of stalling the panel on a
 * skeleton forever.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { healthResponse, json, runResponse } from '../src/host/routes.ts'
import { readSettings } from '../src/host/settings.ts'
import { RUN_ROUTE, HEALTH_ROUTE } from '../src/shared/protocol.ts'

/** A `ctx` whose llm streams the given chunks and then optionally fails. */
function fakeContext({ chunks = [], fail = null, selection = null } = {}) {
  const calls = []
  const ctx = {
    connection: { fetch: { register: route => { calls.push(route); return async () => {} } } },
    llm: {
      prepareCall: async (config) => ({
        config,
        stream: async function* () {
          // Chunks first, then the failure: that is the shape a provider takes
          // when it dies mid-answer, and the one the panel has to survive.
          for (const chunk of chunks) yield chunk
          if (fail !== null) throw fail
        },
      }),
    },
    get(name) {
      if (name === 'agentDefaultModel' && selection !== null) {
        return { currentSelection: () => selection }
      }
      return undefined
    },
    effect(setup) { setup() },
  }
  return { ctx, calls }
}

/** A POST request carrying one analysis body. */
function postRequest(body) {
  return new Request(`http://127.0.0.1:8355${RUN_ROUTE}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

/** Read an NDJSON response into its events. */
async function events(response) {
  const text = await response.text()
  return text.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line))
}

test('a ready route streams deltas and a done', async () => {
  const { ctx } = fakeContext({
    chunks: [
      { type: 'text-delta', text: '协调' },
      { type: 'text-delta', text: '（reconciliation）' },
      { type: 'finish', reason: { kind: 'stop' } },
    ],
    selection: { provider: 'test', model: 'test-model' },
  })
  const settings = readSettings({})
  const response = await runResponse(ctx, settings, postRequest({ action: 'translate', text: 'reconciliation' }))

  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-type') ?? '', /ndjson/u)
  assert.deepEqual(await events(response), [
    { type: 'delta', text: '协调' },
    { type: 'delta', text: '（reconciliation）' },
    { type: 'done' },
  ])
})

test('reasoning deltas are forwarded so a reasoning route streams during thinking', async () => {
  const { ctx } = fakeContext({
    chunks: [
      { type: 'reasoning-delta', text: 'let me think...' },
      { type: 'text-delta', text: '协调' },
      { type: 'finish', reason: { kind: 'stop' } },
    ],
    selection: { provider: 'trae', model: 'DeepSeek-V4-Flash-Official' },
  })
  const settings = readSettings({})
  const response = await runResponse(ctx, settings, postRequest({ action: 'translate', text: 'reconciliation' }))

  assert.equal(response.status, 200)
  const list = await events(response)
  assert.deepEqual(list[0], { type: 'reasoning', text: 'let me think...' }, 'reasoning is forwarded as its own event')
  assert.deepEqual(list[1], { type: 'delta', text: '协调' }, 'the answer follows the reasoning')
  assert.equal(list.at(-1).type, 'done')
})

test('a model failure arrives as a final error event, not a hung stream', async () => {
  const { ctx } = fakeContext({
    chunks: [{ type: 'text-delta', text: 'partial' }],
    fail: Object.assign(new Error('invalid api key'), { code: 'E_AUTH' }),
    selection: { provider: 'test', model: 'test-model' },
  })
  const settings = readSettings({})
  const response = await runResponse(ctx, settings, postRequest({ action: 'explain', text: 'dirty' }))

  assert.equal(response.status, 200)
  const list = await events(response)
  // The half answer is delivered first, then the failure: a reader keeps what
  // arrived instead of losing it to a non-200.
  assert.deepEqual(list[0], { type: 'delta', text: 'partial' })
  assert.equal(list.at(-1).type, 'error')
})

test('a missing model is refused before any stream starts', async () => {
  const { ctx } = fakeContext({ selection: null })
  const settings = readSettings({})
  const response = await runResponse(ctx, settings, postRequest({ action: 'translate', text: 'x' }))
  assert.equal(response.status, 503)
  const body = await response.json()
  assert.equal(body.code, 'E_NO_MODEL')
})

test('a disabled row refuses instead of leaving the panel waiting', async () => {
  const { ctx } = fakeContext({ selection: { provider: 'test', model: 'm' } })
  const settings = readSettings({ enabled: false })
  const response = await runResponse(ctx, settings, postRequest({ action: 'translate', text: 'x' }))
  assert.equal(response.status, 503)
})

test('a malformed body is refused with a code', async () => {
  const { ctx } = fakeContext({ selection: { provider: 'test', model: 'm' } })
  const settings = readSettings({})
  const response = await runResponse(ctx, settings, postRequest({ action: 'translate', text: '' }))
  assert.equal(response.status, 400)
  const body = await response.json()
  assert.equal(body.code, 'E_EMPTY')
})

test('a non-JSON content type is refused before the body is read', async () => {
  const { ctx } = fakeContext({ selection: { provider: 'test', model: 'm' } })
  const settings = readSettings({})
  const request = new Request(`http://127.0.0.1:8355${RUN_ROUTE}`, {
    method: 'POST',
    headers: { 'content-type': 'text/plain' },
    body: 'hello',
  })
  const response = await runResponse(ctx, settings, request)
  assert.equal(response.status, 415)
})

test('health reports the resolved route so the panel can explain a dead one', async () => {
  const { ctx } = fakeContext({ selection: { provider: 'trae', model: 'deepseek-v4.1-flash' } })
  const response = healthResponse(ctx, readSettings({}))
  assert.equal(response.status, 200)
  const body = await response.json()
  assert.equal(body.ok, true)
  assert.equal(body.provider, 'trae')
  assert.equal(body.model, 'deepseek-v4.1-flash')
})

test('health stays honest when no route resolves', async () => {
  const { ctx } = fakeContext({ selection: null })
  const response = healthResponse(ctx, readSettings({}))
  const body = await response.json()
  assert.equal(body.ok, false)
  assert.equal(typeof body.reason, 'string')
  assert.ok(body.reason.length > 0)
})

test('both routes register with the connection carrier', async () => {
  const { apply, inject, name } = await import('../index.js')
  assert.equal(name, 'selection-assistant')
  assert.deepEqual([...inject].sort(), ['connection', 'llm'])

  const registered = []
  const { ctx } = fakeContext({ selection: { provider: 'test', model: 'm' } })
  ctx.connection.fetch.register = route => {
    registered.push(route)
    return async () => {}
  }
  apply(ctx, {})
  const paths = registered.map(route => route.path).sort()
  assert.deepEqual(paths, [HEALTH_ROUTE, RUN_ROUTE].sort())
  assert.equal(registered.find(r => r.path === RUN_ROUTE)?.methods[0], 'POST')
  assert.equal(registered.find(r => r.path === HEALTH_ROUTE)?.methods[0], 'GET')
})

test('json is never cached', () => {
  const response = json(200, { ok: true })
  assert.equal(response.headers.get('cache-control'), 'no-store')
})

test('a request that never leaves the page is reported as a transport failure', async () => {
  // The panel used to map this onto "the model was unreachable", which points the
  // reader at their model settings when the real fault is a blocked scheme, a CSP
  // refusal, or a dead listener — none of which any model setting can fix.
  const { failureOf } = await import('../src/client/api.ts')
  const failure = failureOf('E_TRANSPORT', 'Failed to fetch')
  assert.equal(failure.code, 'E_TRANSPORT')
  assert.match(failure.message, /never reached the Host/u)
  assert.match(failure.message, /Failed to fetch/u, 'the transport reason must survive')
})
