/**
 * Build the bundle's two published artefacts from the TypeScript sources.
 *
 * - `index.js` — the Host half, an ES module Cordis loads. Bundled so the
 *   published file is one readable module with no relative imports to resolve
 *   from a package root that sits above `src/`.
 * - `client.js` — the browser half, bundled into ONE
 *   `window.__ModuleLoader__.load({ id, factory })` call. The loader's `require`
 *   resolves only the shell's module table, so the browser half cannot import a
 *   relative file at runtime; bundling is what makes the source split possible.
 *
 * React stays external in the browser bundle so the panel shares the shell's
 * React instance. Nothing is external in the Host bundle: it has no runtime
 * dependencies at all.
 *
 * @module @lemonsleet/dsh-selection-assistant/build
 */
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as esbuild from 'esbuild'

const ROOT = dirname(fileURLToPath(import.meta.url))
const PACKAGE_NAME = '@lemonsleet/dsh-selection-assistant'

/** Modules the shell provides; they stay external so React is not duplicated. */
const EXTERNAL = ['react', 'react-dom', 'react/jsx-runtime']

/**
 * Compile and bundle the Host half.
 * @returns the module source to publish as `index.js`.
 */
async function buildHost() {
  const result = await esbuild.build({
    entryPoints: [join(ROOT, 'src', 'index.ts')],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: ['node22'],
    legalComments: 'none',
    logLevel: 'warning',
    charset: 'utf8',
    // The Cordis row is `apply`, `name`, and `inject`; a default export would
    // make the loader look for a service class instead.
    banner: {
      js: `/**
 * Host half of the Selection assistant bundle.
 *
 * GENERATED from src/ by \`node build.js\` — do not edit by hand.
 */`,
    },
  })
  return result.outputFiles[0].text
}

/**
 * Compile and bundle the browser half, then wrap it in the loader call.
 * @returns the module source to publish as `client.js`.
 */
async function buildClient() {
  const result = await esbuild.build({
    entryPoints: [join(ROOT, 'src', 'client', 'bundle.ts')],
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'SelectionAssistantBundle',
    platform: 'browser',
    target: ['chrome120'],
    external: EXTERNAL,
    legalComments: 'none',
    logLevel: 'warning',
    charset: 'utf8',
  })
  const body = result.outputFiles[0].text
  const css = await readFile(join(ROOT, 'src', 'client', 'styles.css'), 'utf8')
  return wrapClient(body, css)
}

/**
 * Wrap the compiled modules in the loader call the shell expects.
 *
 * The bundle's externals are rewritten to the loader's own `require`, so React
 * and react-dom resolve to the shell's instances rather than being duplicated.
 *
 * @param body - the compiled IIFE.
 * @param css - the stylesheet, injected once through an effect.
 * @returns the client entry file contents.
 */
function wrapClient(body, css) {
  const indented = body.split('\n').map(line => (line === '' ? '' : `    ${line}`)).join('\n')
  return `/**
 * Browser half of the Selection assistant bundle.
 *
 * GENERATED from src/client by \`node build.js\` — do not edit by hand.
 *
 * The loader's \`require\` resolves only the shell's module table, so every
 * relative import in the source is bundled in here and React stays external.
 */
window.__ModuleLoader__.load({
  id: ${JSON.stringify(PACKAGE_NAME)},
  factory(require) {
    const react = require('react')
    const reactDom = require('react-dom')
    const jsxRuntime = require('react/jsx-runtime')

${indented}

    // esbuild hands back a CommonJS-style namespace: the symbols live on
    // getters, so they are read once here rather than assumed to be plain keys.
    const entry = SelectionAssistantBundle
    const NS = entry.NS
    const dictionaries = entry.dictionaries
    const createAssistant = entry.createAssistant
    const hideNativeQuote = entry.hideNativeQuote

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => {
          const tag = document.createElement('style')
          tag.setAttribute('data-plugin', ${JSON.stringify(PACKAGE_NAME)})
          tag.textContent = ${JSON.stringify(css)}
          document.head.appendChild(tag)
          return () => { tag.remove() }
        }, 'selection-assistant: styles')
        ctx.effect(
          () => ctx.locale.register(NS, dictionaries),
          'selection-assistant: dictionaries',
        )
        // The shell's own quote button is replaced by an empty cell: this bundle
        // offers the same action as the first button of its bubble, and leaving
        // both in place put two identical buttons beside one selection.
        ctx.effect(
          () => { hideNativeQuote(ctx.slots) },
          'selection-assistant: hide the native quote button',
        )
        // \`conversation.composer.dock\` is a session-scope list: additive, always
        // mounted, and it carries the session props this panel needs
        // (\`useSession\`, \`inputActions\`) which a root-scope slot such as
        // \`shell.overlay\` does not provide. The panel itself is portalled to
        // \`document.body\`, so the dock's clipping and scrolling never reach it.
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'selection-assistant',
          order: 6,
          locale: NS,
        }, createAssistant(ctx)))
      },
    }
  },
})
`
}

/**
 * Write both artefacts.
 * @param check - true to compile without writing.
 * @returns build statistics.
 */
async function build(check) {
  const [host, client] = await Promise.all([buildHost(), buildClient()])
  if (check) return { clientBytes: Buffer.byteLength(client), hostBytes: Buffer.byteLength(host) }
  await writeFile(join(ROOT, 'index.js'), host, 'utf8')
  await writeFile(join(ROOT, 'client.js'), client, 'utf8')
  return { clientBytes: Buffer.byteLength(client), hostBytes: Buffer.byteLength(host) }
}

const check = process.argv.includes('--check')
const result = await build(check)
if (check) {
  console.log('both halves compile')
} else {
  console.log(`index.js   ${result.hostBytes} bytes`)
  console.log(`client.js  ${result.clientBytes} bytes`)
}
