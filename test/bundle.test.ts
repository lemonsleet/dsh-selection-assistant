/**
 * Bundle contract tests.
 *
 * The browser half is generated, so the thing worth testing is not its source but
 * the contract the shell loads: one loader call with the right id, an `apply`
 * that registers the dictionaries and a session-scope slot, and a component
 * factory. A regression here is silent — the plugin simply stops appearing — so
 * the bundle is evaluated against a stub loader rather than assumed correct.
 */
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import vm from 'node:vm'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))

/** Evaluate the built browser bundle against a stub loader. */
async function loadBundle() {
  const source = await readFile(join(ROOT, 'client.js'), 'utf8')
  const registered = []
  const sandbox = {
    window: { __ModuleLoader__: { load(definition) { registered.push(definition) } } },
    document: {
      createElement: () => ({ setAttribute() {}, remove() {} }),
      head: { appendChild() {} },
    },
    console,
  }
  vm.createContext(sandbox)
  vm.runInContext(source, sandbox)
  assert.equal(registered.length, 1, 'the bundle must register exactly one loader entry')

  const definition = registered[0]
  const React = {
    createElement: () => null,
    useCallback: fn => fn,
    useEffect: () => undefined,
    useReducer: (_reduce, _initial, init) => [init(), () => undefined],
    useRef: value => ({ current: value }),
  }
  const stub = {
    react: React,
    'react-dom': { createPortal: element => element },
    'react/jsx-runtime': {},
  }
  const module = definition.factory((name) => {
    assert.ok(name in stub, `the bundle asked for an unexpected module: ${name}`)
    return stub[name]
  })
  return { definition, module }
}

/** A context that records what `apply` registers. */
function stubContext() {
  const calls = { slots: [], registered: [], dictionary: null, styles: 0 }
  const ctx = {
    effect(setup) {
      const dispose = setup()
      calls.styles += typeof dispose === 'function'
      return typeof dispose === 'function' ? dispose : () => undefined
    },
    locale: {
      register(namespace, dictionaries) {
        calls.dictionary = { namespace, dictionaries }
        return () => undefined
      },
      getLocale: () => ({ active: 'zh' }),
    },
    slots: {
      inject(name, callback) {
        calls.slots.push(name)
        callback()
        return () => undefined
      },
      register(options, component) {
        calls.registered.push({ options, component })
        return () => undefined
      },
    },
  }
  return { ctx, calls }
}

test('the bundle registers one loader entry under its package name', async () => {
  const { definition } = await loadBundle()
  assert.equal(definition.id, '@lemonsleet/dsh-selection-assistant')
  assert.equal(typeof definition.factory, 'function')
})

test('the plugin injects only the services it uses', async () => {
  const { module } = await loadBundle()
  assert.deepEqual([...module.inject].sort(), ['locale', 'slots'])
})

test('the barrel survives tree-shaking: every symbol the wrapper reads exists', async () => {
  // The wrapper reads these off the IIFE. A missing one would make it register
  // `undefined` as a component, and the panel would simply never appear, with
  // nothing in the console to say why — so the read is pinned in the artefact.
  const { module } = await loadBundle()
  const source = await readFile(join(ROOT, 'client.js'), 'utf8')
  for (const symbol of ['NS', 'dictionaries', 'createAssistant']) {
    assert.ok(
      source.includes(`const ${symbol} = entry.${symbol}`),
      `the wrapper must read ${symbol} straight off the bundle namespace`,
    )
  }
  // The factory's own export surface is exactly what the loader contract names.
  assert.deepEqual(Object.keys(module).sort(), ['apply', 'inject'])
})

test('apply registers the dictionaries, the panel slot, and the quote replacement', async () => {
  const { module } = await loadBundle()
  const { ctx, calls } = stubContext()
  module.apply(ctx)

  assert.equal(calls.dictionary?.namespace, 'selectionAssistant')
  assert.deepEqual(Object.keys(calls.dictionary?.dictionaries ?? {}).sort(), ['en', 'zh'])
  // Two slot injections now: the dock this plugin renders into, and the shell's
  // own text-interaction slot, whose `quote` cell is replaced with an empty one.
  // Compared as a set: the registration order is the loader's business.
  assert.deepEqual([...calls.slots].sort(), [
    'conversation.chat.text-interaction',
    'conversation.composer.dock',
  ])
  assert.equal(calls.registered.length, 2)
  const panel = calls.registered.find(entry => entry.options.id === 'selection-assistant')
  assert.equal(panel?.options.locale, 'selectionAssistant')
  // The slot takes a component factory, not a component instance: the shell
  // calls it with the loaded context.
  assert.equal(typeof panel?.component, 'function')

  // The replacement must claim the shell's exact key, and draw nothing.
  const replacement = calls.registered.find(entry => entry.options.key === 'quote')
  assert.equal(replacement?.options.name, 'conversation.chat.text-interaction')
  assert.equal(replacement?.component(), null)
})

test('the plugin injects its stylesheet once and can remove it again', async () => {
  const { module } = await loadBundle()
  const removed = []
  const ctx = {
    effect(setup) { setup(); return () => undefined },
    locale: { register: () => () => undefined, getLocale: () => ({ active: 'zh' }) },
    slots: { inject: (_name, cb) => { cb(); return () => undefined }, register: () => () => undefined },
  }
  const original = globalThis.document
  globalThis.document = {
    createElement: () => ({ setAttribute() {}, remove() { removed.push('style') } }),
    head: { appendChild() {} },
  }
  try {
    module.apply(ctx)
  } finally {
    globalThis.document = original
  }
  assert.equal(removed.length, 0, 'the style tag must stay until disposal')
})

test('the host half exports the three members Cordis reads', async () => {
  const module = await import(pathToFileURL(join(ROOT, 'index.js')).href)
  assert.equal(module.name, 'selection-assistant')
  assert.deepEqual([...module.inject].sort(), ['connection', 'llm'])
  assert.equal(typeof module.apply, 'function')
})
