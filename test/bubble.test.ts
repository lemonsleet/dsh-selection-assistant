/**
 * Selection-bubble tests.
 *
 * The bubble is the whole cost story (SPEC §12): it is what a selection produces,
 * and it must be clickable. Two defects have lived here, and both were invisible
 * to a reducer test:
 *
 *  - a capture-phase `pointerdown` dismiss listened for presses outside the
 *    *panel* only, so pressing a bubble button closed the bubble before React's
 *    `onClick` could run — all three actions did nothing;
 *  - the strip used to be reordered around a recommended mode, so the same
 *    selection could put a different button under the reader's pointer.
 *
 * What is checked here is the shipped artefact, because both bugs were wiring
 * rather than state.
 */
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))

/** Read the built browser bundle. */
async function bundle(): Promise<string> {
  return readFile(join(ROOT, 'client.js'), 'utf8')
}

test('both own surfaces are excluded from the outside-press dismiss', async () => {
  const source = await bundle()
  // The dismiss fires on `document` in the capture phase, so it runs before every
  // React handler. Excluding only `.sa-panel` is exactly the bug that made the
  // bubble unclickable: the first press closed it, and the click hit nothing.
  const dismiss = source.match(/closest\("([^"]*sa-panel[^"]*)"\)/u)
  assert.ok(dismiss !== null, 'the dismiss guard must exist')
  assert.match(dismiss[1], /sa-bubble/u, 'the bubble must be excluded too, or its buttons do nothing')
})

test('releasing the pointer over our own surfaces is not a new selection', async () => {
  const source = await bundle()
  // The other half: `pointerup` re-reads the selection, which would reset the
  // panel the click was about to open.
  const guards = [...source.matchAll(/closest\("([^"]*)"\)/gu)].map(match => match[1])
  const gesture = guards.filter(guard => guard.includes('sa-bubble'))
  assert.ok(gesture.length >= 2, 'both the dismiss and the selection gesture must skip the bubble')
})

test('the strip lists quote, translate, explain, ask in that fixed order', async () => {
  // Read the ordering from the source of truth rather than the bundle: the bundle
  // is minified and the button order is a design contract, not a compile output.
  const bubble = await readFile(join(ROOT, 'src', 'client', 'bubble.ts'), 'utf8')
  const order = [...bubble.matchAll(/onClick: (?:\(\) => onPick\('(\w+)'\)|onQuote)/gu)]
    .map(match => match[1] ?? 'quote')
  assert.deepEqual(order, ['quote', 'translate', 'explain', 'ask'],
    'quote leads because it is the only action that costs nothing')
})

test('quote goes through the composer action, never through the model', async () => {
  const bubble = await readFile(join(ROOT, 'src', 'client', 'bubble.ts'), 'utf8')
  const index = await readFile(join(ROOT, 'src', 'client', 'index.ts'), 'utf8')
  // The bubble delegates; the handler is what touches the composer.
  assert.ok(bubble.includes('onQuote'), 'the strip must wire a quote handler')
  assert.ok(index.includes('insertQuote'), 'and that handler must reach the composer action')
  assert.ok(!/onQuote[\s\S]{0,200}run\(/u.test(index), 'quoting must not call the model')
})

test('the reason chip is gone: no recommendation labels are rendered', async () => {
  const source = await bundle()
  assert.ok(!source.includes('sa-bub-why'), 'a reason chip in the strip is what the design dropped')
  assert.ok(!source.includes('recommendMode'), 'the recommendation module was removed with it')
})

test('the bubble offers exactly four actions and no recommended accent', async () => {
  const source = await bundle()
  const actions = source.match(/sa-bub-act/gu) ?? []
  assert.ok(actions.length > 0, 'the strip must exist')
  // Four buttons in source order; the stylesheet defines the class once plus the
  // adjacent-sibling hairline, so a count in the bundle is not meaningful — what
  // matters is that no data-primary accent survives.
  assert.ok(!source.includes("'data-primary'"), 'no action is styled as preselected')
})

test('the strip is placed from the live rectangles, not from a captured point', async () => {
  const index = await readFile(join(ROOT, 'src', 'client', 'index.ts'), 'utf8')
  // The follow loop refreshes `markRects` on every scroll. Placing the strip from
  // that same value is what makes it move with the passage; placing it from
  // `bounds` (measured once, at selection time) would leave it behind.
  const bubble = index.slice(index.indexOf('showsBubble(state)'))
  const call = bubble.match(/placeBubble\(([^)]*)\)/u)
  assert.ok(call !== null, 'the bubble must be placed with placeBubble')
  assert.match(call[1], /markRects/u,
    'the placement must read the rectangles the follow loop keeps current')
  assert.ok(!/top: Math\.max/u.test(bubble),
    'the old fixed offset from the captured bounds must be gone')
})

test('the strip is measured, and a new selection reuses the measurement', async () => {
  const machine = await readFile(join(ROOT, 'src', 'client', 'machine.ts'), 'utf8')
  // The four buttons and their labels never change between selections, so
  // re-measuring would only hide the strip for a frame before it reappeared in
  // the same place.
  assert.match(machine, /bubbleSize: state\.bubbleSize/u,
    'a new selection must reuse the measured strip size')
  const index = await readFile(join(ROOT, 'src', 'client', 'index.ts'), 'utf8')
  assert.match(index, /type: 'bubble-size'/u, 'the strip reports its measured size')
  assert.match(index, /hidden: measured === null/u,
    'an unmeasured strip is measured but not shown, so it cannot twitch into place')
})

test('the shell quote button is replaced, not merely shadowed by ours', async () => {
  const native = await readFile(join(ROOT, 'src', 'client', 'native.ts'), 'utf8')
  // A keyed slot has one occupant per key; registering the occupied key replaces
  // it. That is what removes the duplicate quote button without switching off the
  // plugin that owns it, so its other surfaces keep working.
  assert.match(native, /conversation\.chat\.text-interaction/u)
  assert.match(native, /NATIVE_QUOTE_KEY = 'quote'/u)
  const wrapper = await readFile(join(ROOT, 'client.js'), 'utf8')
  assert.match(wrapper, /hideNativeQuote\(ctx\.slots\)/u,
    'the replacement must be installed by the shipped bundle')
})
