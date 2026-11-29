/**
 * Placement tests.
 *
 * The spec's positioning rules are a list of edge cases, so they are tested as
 * a list of edge cases against fake geometry: no DOM, no timing, no browser.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { place, placeBubble, unionOf, describeSelection, type Box } from '../src/client/selection.ts'
import { PANEL_WIDTH, PANEL_MAX_HEIGHT, PANEL_MIN_HEIGHT } from '../src/shared/protocol.ts'

/** A box from the four edges, so tests read like the spec. */
function box(left: number, top: number, right: number, bottom: number): Box {
  return { left, top, right, bottom, width: right - left, height: bottom - top }
}

const VIEWPORT = { width: 1200, height: 800 }

test('sits 8px below the selection, aligned to its left edge', () => {
  const anchor = box(300, 200, 500, 220)
  const result = place(anchor, { width: PANEL_WIDTH, height: 300 }, VIEWPORT)
  assert.equal(result.top, 228)
  // Left-aligned, not centred: centring would push a long selection's panel out.
  assert.equal(result.left, 300)
  assert.equal(result.flipped, false)
  assert.equal(result.origin, '50% 0%')
})

test('flips above only when there is no room below and above is roomier', () => {
  const anchor = box(300, 700, 500, 730)
  const result = place(anchor, { width: PANEL_WIDTH, height: 300 }, VIEWPORT)
  assert.equal(result.flipped, true)
  assert.equal(result.top, 700 - 8 - 300)
  assert.equal(result.origin, '50% 100%')
})

test('stays below when neither side fits but below is roomier', () => {
  const anchor = box(300, 100, 500, 140)
  const viewport = { width: 1200, height: 400 }
  const result = place(anchor, { width: PANEL_WIDTH, height: 300 }, viewport)
  assert.equal(result.flipped, false)
  assert.ok(result.maxHeight >= PANEL_MIN_HEIGHT)
  // Whatever it decided, the panel must fit inside the viewport it was given.
  assert.ok(result.top + result.maxHeight <= viewport.height)
})

test('pushes right, then left, keeping 12px from each edge', () => {
  const wide = { width: PANEL_WIDTH, height: 200 }
  const nearRight = place(box(1100, 100, 1150, 120), wide, VIEWPORT)
  assert.equal(nearRight.left, VIEWPORT.width - 12 - PANEL_WIDTH)

  const nearLeft = place(box(2, 100, 60, 120), wide, VIEWPORT)
  assert.equal(nearLeft.left, 12)
})

test('a viewport narrower than the panel pins it to the left margin', () => {
  const result = place(box(40, 100, 200, 120), { width: PANEL_WIDTH, height: 200 }, { width: 380, height: 700 })
  assert.equal(result.left, 12)
})

test('caps the height at the spec maximum and keeps at least the minimum', () => {
  const tall = place(box(100, 40, 300, 60), { width: PANEL_WIDTH, height: 900 }, VIEWPORT)
  assert.equal(tall.maxHeight, PANEL_MAX_HEIGHT)
  assert.equal(tall.top + tall.maxHeight <= VIEWPORT.height, true)
})

test('a flipped panel is offset from its capped height, not its wanted height', () => {
  // 60px of room above, a 300px panel: it must flip, then be capped, and its top
  // must be derived from the capped height or it hangs off the bottom edge.
  const anchor = box(100, 400, 300, 760)
  const viewport = { width: 1200, height: 800 }
  const result = place(anchor, { width: PANEL_WIDTH, height: 300 }, viewport)
  assert.equal(result.flipped, true)
  assert.ok(result.maxHeight >= PANEL_MIN_HEIGHT)
  assert.ok(result.top >= 12, `top ${result.top} must respect the margin`)
  assert.ok(result.top + result.maxHeight <= anchor.top - 8 + 1)
})

test('unionOf reports the bounding box and refuses an empty list', () => {
  assert.equal(unionOf([]), null)
  const union = unionOf([box(10, 10, 50, 20), box(30, 30, 80, 90)])
  assert.deepEqual(
    union === null ? null : { left: union.left, top: union.top, right: union.right, bottom: union.bottom },
    { left: 10, top: 10, right: 80, bottom: 90 },
  )
})

test('a selection with no visible rectangle is refused', () => {
  assert.equal(describeSelection('hello', [], '', undefined as never), null)
  assert.equal(describeSelection('hello', [box(10, 10, 10, 10)], '', undefined as never), null)
})

test('a selection keeps its text, bounds, and bounded context', () => {
  const selection = describeSelection(
    'reconciliation',
    [box(10, 20, 90, 40), box(10, 40, 60, 60)],
    'x'.repeat(5000),
    undefined as never,
  )
  assert.notEqual(selection, null)
  assert.equal(selection?.text, 'reconciliation')
  assert.equal(selection?.bounds.top, 20)
  assert.equal(selection?.bounds.bottom, 60)
  assert.ok((selection?.context.length ?? 0) <= 1200)
})

test('the action strip sits below the selection, left-aligned', () => {
  // Two lines; "below and left" is a statement about the whole highlight, so the
  // strip hangs off the bounding box rather than off the last line's edge.
  const rects = [box(100, 200, 500, 220), box(100, 220, 260, 240)]
  const size = { width: 220, height: 32 }
  const at = placeBubble(rects, size, VIEWPORT)
  assert.equal(at.top, 240 + 6)
  assert.equal(at.left, 100)
})

test('the strip keeps a constant offset while the page scrolls', () => {
  const size = { width: 220, height: 32 }
  const before = placeBubble([box(100, 300, 400, 320)], size, VIEWPORT)
  // Same passage, scrolled up 120px: the offset from the text must not change.
  const after = placeBubble([box(100, 180, 400, 200)], size, VIEWPORT)
  assert.equal(before.left, after.left)
  assert.equal(before.top - 300, after.top - 180)
})

test('the strip flips above a selection with no room below it', () => {
  const at = placeBubble([box(100, 760, 300, 780)], { width: 200, height: 32 }, VIEWPORT)
  // Below would be off-screen; above the passage is the only visible choice.
  assert.equal(at.top, 760 - 6 - 32)
})

test('the strip stays inside the viewport at both edges', () => {
  const size = { width: 240, height: 32 }
  // Left-aligned to the passage, so a passage near the right edge overflows and
  // the clamp keeps it visible without moving it away from the text.
  const right = placeBubble([box(1100, 300, 1200, 320)], size, VIEWPORT)
  assert.equal(right.left, VIEWPORT.width - 8 - size.width)
  const left = placeBubble([box(2, 300, 30, 320)], size, VIEWPORT)
  assert.equal(left.left, 8)
})
