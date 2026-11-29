/**
 * Panel state machine tests.
 *
 * These are the rules that were actually wrong in earlier attempts at this
 * feature, so they are pinned here rather than checked by clicking around: a
 * closed panel reopening, a pinned panel keeping its text, a failure keeping the
 * selection, and a tab switch keeping the other tabs' answers.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  closesOnOutsidePress,
  countLabel,
  followsSelection,
  initialState,
  isOpen,
  isStreaming,
  reduce,
  showsBubble,
  showsPanel,
  type PanelAction,
  type PanelState,
} from '../src/client/machine.ts'
import type { Box, Placement } from '../src/client/selection.ts'

const ANCHOR: Placement = {
  left: 100,
  top: 200,
  maxHeight: 540,
  origin: '50% 0%',
  flipped: false,
  clipped: false,
}
const BOUNDS: Box = { left: 100, top: 180, right: 300, bottom: 196, width: 200, height: 16 }
const RECTS: readonly Box[] = [
  { left: 100, top: 180, right: 300, bottom: 196, width: 200, height: 16 },
]

/** Apply a list of actions in order. */
function fold(actions: readonly PanelAction[]): PanelState {
  return actions.reduce(reduce, initialState())
}

/** Open the panel on a selection. */
function opened(text = 'dirty'): PanelState {
  return reduce(initialState(), { type: 'select', text, anchor: ANCHOR, bounds: BOUNDS, rects: RECTS })
}

test('starts closed', () => {
  assert.equal(isOpen(initialState()), false)
  assert.equal(isStreaming(initialState()), false)
})

test('a selection produces the bubble, not the panel', () => {
  const state = opened()
  assert.equal(isOpen(state), true)
  // The bubble is the default result of a selection: three buttons, no request,
  // no cost (SPEC §12.3). The panel is the *next* step, not this one.
  assert.equal(state.phase, 'bubble')
  assert.equal(showsBubble(state), true)
  assert.equal(showsPanel(state), false)
  assert.equal(state.source, 'dirty')
  assert.equal(state.streaming, false)
})

test('picking a mode expands the panel and names the mode', () => {
  const state = reduce(opened(), { type: 'open', mode: 'explain' })
  assert.equal(state.phase, 'loading')
  assert.equal(state.mode, 'explain')
  assert.equal(showsPanel(state), true)
  assert.equal(showsBubble(state), false)
})

test('picking ask opens idle, because there is no question yet', () => {
  const state = reduce(opened(), { type: 'open', mode: 'ask' })
  assert.equal(state.phase, 'idle')
  assert.equal(state.mode, 'ask')
  assert.equal(state.streaming, false)
})

test('a new selection always resets to the bubble, whatever tab was last open', () => {
  const inAsk = reduce(opened(), { type: 'open', mode: 'ask' })
  assert.equal(inAsk.mode, 'ask')
  const fresh = reduce(inAsk, {
    type: 'select', text: 'another', anchor: ANCHOR, bounds: BOUNDS, rects: RECTS,
  })
  assert.equal(fresh.phase, 'bubble')
  assert.equal(fresh.mode, 'translate', 'the panel resets to its declared default')
})

test('deltas accumulate and a done settles the answer', () => {
  const state = fold([
    { type: 'select', text: 'dirty', anchor: ANCHOR, bounds: BOUNDS, rects: RECTS },
    { type: 'loading' },
    { type: 'delta', text: 'part one ' },
    { type: 'delta', text: 'part two' },
    { type: 'done' },
  ])
  assert.equal(state.answer, 'part one part two')
  assert.equal(state.phase, 'ready')
  assert.equal(state.streaming, false)
})

test('reasoning streams before the answer on a reasoning route', () => {
  const state = fold([
    { type: 'select', text: 'dirty', anchor: ANCHOR, bounds: BOUNDS, rects: RECTS },
    { type: 'open', mode: 'translate' },
    { type: 'reasoning', text: 'thinking...' },
    { type: 'reasoning', text: ' more' },
    { type: 'delta', text: 'answer' },
    { type: 'done' },
  ])
  // Reasoning is tracked but never rendered (D-013): it exists so the panel can
  // tell "thinking" from "nothing has arrived", which is what drives the live
  // indicator instead of the skeleton.
  assert.equal(state.reasoning, 'thinking... more', 'reasoning accumulates')
  assert.equal(state.answer, 'answer', 'the answer follows the reasoning')
  assert.equal(state.phase, 'ready')
  assert.equal(state.streaming, false)
})

test('reasoning alone moves the panel off the skeleton', () => {
  // The panel draws a skeleton only while `loading`. A reasoning token has to
  // flip the phase, or the whole thinking wait looks like a request that never
  // started — which is exactly how "streaming is broken" was reported.
  const state = fold([
    { type: 'select', text: 'dirty', anchor: ANCHOR, bounds: BOUNDS, rects: RECTS },
    { type: 'open', mode: 'translate' },
    { type: 'reasoning', text: 'thinking...' },
  ])
  assert.equal(state.phase, 'ready', 'a reasoning token ends the skeleton phase')
  assert.equal(state.streaming, true, 'and the panel knows tokens are arriving')
  assert.equal(state.answer, '', 'while the answer itself is still empty')
})

test('reasoning is cleared when a new request starts', () => {
  const state = fold([
    { type: 'select', text: 'dirty', anchor: ANCHOR, bounds: BOUNDS, rects: RECTS },
    { type: 'open', mode: 'translate' },
    { type: 'reasoning', text: 'old thinking' },
    { type: 'delta', text: 'old answer' },
    { type: 'loading' },
  ])
  assert.equal(state.reasoning, '', 'loading clears reasoning')
  assert.equal(state.answer, '', 'loading clears the answer too')
})

test('switching tabs restores each tab\'s own reasoning', () => {
  const state = fold([
    { type: 'select', text: 'dirty', anchor: ANCHOR, bounds: BOUNDS, rects: RECTS },
    { type: 'open', mode: 'translate' },
    { type: 'reasoning', text: 'translate thinking' },
    { type: 'delta', text: 'translation' },
    { type: 'done' },
    { type: 'mode', mode: 'explain' },
  ])
  assert.equal(state.reasoning, '', 'explain tab has no reasoning yet')
  assert.equal(state.answer, '', 'explain tab has no answer yet')
  // Switch back to translate — its reasoning must survive.
  const back = reduce(state, { type: 'mode', mode: 'translate' })
  assert.equal(back.reasoning, 'translate thinking', 'translate tab keeps its reasoning')
  assert.equal(back.answer, 'translation', 'translate tab keeps its answer')
})

test('a failure keeps the source line, so retrying is visibly the same job', () => {
  const state = fold([
    { type: 'select', text: 'reconciliation', anchor: ANCHOR, bounds: BOUNDS, rects: RECTS },
    { type: 'fail', message: 'The model was unreachable', code: 'E_INTERNAL' },
  ])
  assert.equal(state.phase, 'failed')
  assert.equal(state.source, 'reconciliation')
  assert.equal(state.failure, 'The model was unreachable')
  assert.equal(state.failureCode, 'E_INTERNAL')
})

test('a stopped stream keeps the half answer', () => {
  const state = fold([
    { type: 'select', text: 'key', anchor: ANCHOR, bounds: BOUNDS, rects: RECTS },
    { type: 'loading' },
    { type: 'delta', text: 'a half answer' },
    { type: 'stop' },
  ])
  assert.equal(state.phase, 'ready')
  assert.equal(state.answer, 'a half answer')
  assert.equal(state.streaming, false)
})

test('a stopped stream with nothing received is a failure, not an empty panel', () => {
  const state = fold([
    { type: 'select', text: 'key', anchor: ANCHOR, bounds: BOUNDS, rects: RECTS },
    { type: 'loading' },
    { type: 'stop' },
  ])
  assert.equal(state.phase, 'failed')
})

test('closing hides the panel but keeps the selection for a reopen', () => {
  const closed = fold([
    { type: 'select', text: 'dirty', anchor: ANCHOR, bounds: BOUNDS, rects: RECTS },
    { type: 'close' },
  ])
  assert.equal(isOpen(closed), false)
  assert.equal(closed.source, 'dirty')

  // Selecting the same passage again reopens immediately.
  const reopened = reduce(closed, {
    type: 'select', text: 'dirty', anchor: ANCHOR, bounds: BOUNDS, rects: RECTS,
  })
  assert.equal(isOpen(reopened), true)
  assert.equal(reopened.source, 'dirty')
})

test('a pinned panel keeps its text when the reader selects elsewhere', () => {
  const pinned = fold([
    { type: 'select', text: 'dirty', anchor: ANCHOR, bounds: BOUNDS, rects: RECTS },
    { type: 'pin', pinned: true },
    { type: 'select', text: 'something else', anchor: ANCHOR, bounds: BOUNDS, rects: RECTS },
  ])
  assert.equal(pinned.source, 'dirty')
  assert.equal(pinned.pinned, true)
})

test('only an open, unpinned panel closes on an outside press', () => {
  const unpinned = opened()
  assert.equal(closesOnOutsidePress(unpinned), true)
  assert.equal(closesOnOutsidePress(reduce(unpinned, { type: 'pin', pinned: true })), false)
  assert.equal(closesOnOutsidePress(initialState()), false)
})

test('a follow-up turn is kept and the draft cleared', () => {
  const state = fold([
    { type: 'select', text: 'key', anchor: ANCHOR, bounds: BOUNDS, rects: RECTS },
    { type: 'mode', mode: 'ask' },
    { type: 'question', text: 'why stale?' },
    { type: 'asking', question: 'why stale?' },
    { type: 'delta', text: 'Because the list re-keys.' },
    { type: 'pushed', question: 'why stale?', answer: 'Because the list re-keys.' },
    { type: 'done' },
  ])
  assert.equal(state.history.length, 1)
  assert.equal(state.history[0]?.question, 'why stale?')
  assert.equal(state.question, '')
  assert.equal(state.pending, '', 'the in-flight question is folded into the history')
  // The live answer clears with the archive: otherwise the next follow-up would
  // be appended to this turn's text.
  assert.equal(state.answer, '')
})

test('a sent question is visible before the first token arrives', () => {
  // The defect this pins: the question used to live only in the textarea until
  // `pushed` fired at the end of the answer, so a slow model showed an empty
  // thread and the reader could not tell whether their question was sent.
  const state = fold([
    { type: 'select', text: 'key', anchor: ANCHOR, bounds: BOUNDS, rects: RECTS },
    { type: 'mode', mode: 'ask' },
    { type: 'question', text: 'why stale?' },
    { type: 'asking', question: 'why stale?' },
  ])
  assert.equal(state.pending, 'why stale?', 'the question is in the thread immediately')
  assert.equal(state.question, '', 'and no longer sits in the draft')
  assert.equal(state.answer, '', 'nothing has been answered yet')
})

test('a blank question is not sent', () => {
  const state = fold([
    { type: 'select', text: 'key', anchor: ANCHOR, bounds: BOUNDS, rects: RECTS },
    { type: 'mode', mode: 'ask' },
    { type: 'asking', question: '   ' },
  ])
  assert.equal(state.pending, '')
})

test('a failed follow-up hands its question back to the draft', () => {
  // The failure block replaces the thread, so the question has to be somewhere
  // the reader can still see and resend — retry reads the draft first.
  const state = fold([
    { type: 'select', text: 'key', anchor: ANCHOR, bounds: BOUNDS, rects: RECTS },
    { type: 'mode', mode: 'ask' },
    { type: 'asking', question: 'why stale?' },
    { type: 'fail', message: 'boom', code: 'E_INTERNAL' },
  ])
  assert.equal(state.phase, 'failed')
  assert.equal(state.question, 'why stale?', 'the question survives for a retry')
  assert.equal(state.pending, '', 'and is not also left in the thread')
})

test('a stopped follow-up also hands its question back', () => {
  // Same reason as a failure: the half answer is kept, so the thread is not
  // gone — but a stopped turn is no longer in flight, and leaving `pending` set
  // would draw the question as if it were still being answered.
  const state = fold([
    { type: 'select', text: 'key', anchor: ANCHOR, bounds: BOUNDS, rects: RECTS },
    { type: 'mode', mode: 'ask' },
    { type: 'asking', question: 'why stale?' },
    { type: 'delta', text: 'Because' },
    { type: 'stop' },
  ])
  assert.equal(state.answer, 'Because', 'the half answer is kept')
  assert.equal(state.pending, '', 'the question is no longer in flight')
  assert.equal(state.question, 'why stale?', 'and can be resent')
})

test('a second follow-up does not inherit the first answer', () => {
  let state = opened()
  state = reduce(state, { type: 'mode', mode: 'ask' })
  state = reduce(state, { type: 'delta', text: 'first answer' })
  state = reduce(state, { type: 'pushed', question: 'q1', answer: 'first answer' })
  state = reduce(state, { type: 'delta', text: 'second answer' })
  assert.equal(state.answer, 'second answer')
  assert.equal(state.history.length, 1)
})

test('history is bounded so a long thread cannot grow without limit', () => {
  let state = opened()
  state = reduce(state, { type: 'mode', mode: 'ask' })
  for (let index = 0; index < 12; index += 1) {
    state = reduce(state, { type: 'pushed', question: `q${index}`, answer: `a${index}` })
  }
  assert.ok(state.history.length <= 6)
  assert.equal(state.history[state.history.length - 1]?.question, 'q11')
})

test('the panel follows its selection unless pinned or dragged', () => {
  assert.equal(followsSelection(opened()), true)
  assert.equal(followsSelection(reduce(opened(), { type: 'pin', pinned: true })), false)
  assert.equal(followsSelection(reduce(opened(), { type: 'drag', left: 10, top: 10 })), false)
})

test('an unknown action returns the same reference', () => {
  const state = opened()
  assert.equal(reduce(state, { type: 'nonsense' } as unknown as PanelAction), state)
})

test('the count chip counts characters for Han text and words otherwise', () => {
  const units = { word: 'words', char: 'chars', wordOne: 'word', charOne: 'char' }
  assert.equal(countLabel('\u534f\u8c03\u7684\u8fc7\u7a0b', units), '5 chars')
  assert.equal(countLabel('key stability', units), '2 words')
})

test('a count of one takes the singular unit', () => {
  // English needs this; Chinese repeats the same character in both fields, so the
  // branch is invisible there. Without it the panel showed "1 words" in English.
  const units = { word: 'words', char: 'chars', wordOne: 'word', charOne: 'char' }
  assert.equal(countLabel('reconciliation', units), '1 word')
  assert.equal(countLabel('\u534f', units), '1 char')

  // And the Chinese copy stays identical in both forms.
  const zh = { word: '\u8bcd', char: '\u5b57', wordOne: '\u8bcd', charOne: '\u5b57' }
  assert.equal(countLabel('key stability', zh), '2 \u8bcd')
  assert.equal(countLabel('reconciliation', zh), '1 \u8bcd')
})

test('a selection keeps its rectangles so the highlight can be drawn', () => {
  const state = opened()
  assert.equal(state.markRects.length, 1)
  assert.equal(state.markRects[0]?.left, 100)
})

test('switching tabs restores that tab instead of clearing the panel', () => {
  // Translate answers, then the reader looks at Explain and comes back: the
  // translation must still be there, and the panel must not show a skeleton for
  // an answer it already has.
  let state = opened()
  state = reduce(state, { type: 'loading' })
  state = reduce(state, { type: 'delta', text: 'A' })
  state = reduce(state, { type: 'done' })
  assert.equal(state.answer, 'A')

  state = reduce(state, { type: 'mode', mode: 'explain' })
  // Explain has never run. The tab opens in `loading`, which is this plugin's
  // signal that a request is owed — an unanswered tab that stayed `idle` showed
  // an empty body with nothing but the source line and never asked for anything.
  assert.equal(state.phase, 'loading')
  assert.equal(state.answer, '')

  state = reduce(state, { type: 'loading' })
  state = reduce(state, { type: 'delta', text: 'B' })
  state = reduce(state, { type: 'done' })

  state = reduce(state, { type: 'mode', mode: 'translate' })
  assert.equal(state.phase, 'ready')
  assert.equal(state.answer, 'A', 'the translation must survive the round trip')

  state = reduce(state, { type: 'mode', mode: 'explain' })
  assert.equal(state.answer, 'B', 'the explanation must survive too')
})

test('each mode keeps its own result, so a failure on one does not poison the others', () => {
  let state = opened()
  state = reduce(state, { type: 'loading' })
  state = reduce(state, { type: 'delta', text: 'ok' })
  state = reduce(state, { type: 'done' })

  state = reduce(state, { type: 'mode', mode: 'explain' })
  state = reduce(state, { type: 'loading' })
  state = reduce(state, { type: 'fail', message: 'boom', code: 'E_INTERNAL' })
  assert.equal(state.phase, 'failed')

  state = reduce(state, { type: 'mode', mode: 'translate' })
  assert.equal(state.phase, 'ready')
  assert.equal(state.answer, 'ok')
  assert.equal(state.failure, '')

  state = reduce(state, { type: 'mode', mode: 'explain' })
  assert.equal(state.phase, 'failed', 'the failure belongs to explain and comes back with it')
  assert.equal(state.failure, 'boom')
})

test('a new selection clears every cached tab', () => {
  let state = opened()
  state = reduce(state, { type: 'delta', text: 'first answer' })
  state = reduce(state, { type: 'done' })
  state = reduce(state, {
    type: 'select', text: 'another passage', anchor: ANCHOR, bounds: BOUNDS, rects: RECTS,
  })
  assert.equal(state.answer, '')
  assert.deepEqual(state.results, {})
  assert.equal(state.markRects.length, 1)
})

test('closing keeps the rectangles so reopening shows the highlight again', () => {
  const state = reduce(opened(), { type: 'close' })
  assert.equal(state.markRects.length, 1)
})

test('closing a pinned panel releases the pin, so the next selection opens', () => {
  // The defect this pins: `select` ignores new selections while pinned, so a
  // closed panel that kept its pin could never be reopened — the panel simply
  // stopped appearing for the rest of the session.
  let state = reduce(opened(), { type: 'pin', pinned: true })
  state = reduce(state, { type: 'drag', left: 50, top: 50 })
  state = reduce(state, { type: 'close' })

  assert.equal(state.phase, 'closed')
  assert.equal(state.pinned, false, 'closing must end the pinned session')
  assert.equal(state.dragged, null, 'and drop the dragged position with it')

  const reopened = reduce(state, {
    type: 'select', text: 'another passage', anchor: ANCHOR, bounds: BOUNDS, rects: RECTS,
  })
  assert.equal(isOpen(reopened), true, 'a closed panel must reopen on a new selection')
  assert.equal(reopened.source, 'another passage')
})

test('a pinned panel still refuses a new selection while it stays open', () => {
  // The other half of the same rule: releasing the pin on close must not make a
  // visible pinned panel start jumping to new selections.
  const pinned = reduce(reduce(opened(), { type: 'pin', pinned: true }), {
    type: 'select', text: 'elsewhere', anchor: ANCHOR, bounds: BOUNDS, rects: RECTS,
  })
  assert.equal(pinned.source, 'dirty')
})

test('the collapse action no longer exists', () => {
  // The header keeps only pin and close; a stale action must be inert rather than
  // clearing anything.
  const state = opened()
  const unknown = { type: 'collapse', collapsed: true } as unknown as PanelAction
  assert.equal(reduce(state, unknown), state)
  assert.equal('collapsed' in state, false, 'the state must not carry a collapse flag')
})

test('scrolling redraws the highlight instead of leaving it behind', () => {
  const start = opened()
  const moved = reduce(start, {
    type: 'marks',
    rects: [{ left: 100, top: 120, right: 300, bottom: 136, width: 200, height: 16 }],
  })
  assert.equal(moved.markRects[0]?.top, 120)
})

test('an unchanged highlight returns the same reference, so scrolling is free', () => {
  const start = opened()
  const same = reduce(start, { type: 'marks', rects: RECTS })
  assert.equal(same, start)
})

test('unpinning drops the dragged position so the panel returns to its passage', () => {
  let state = opened()
  state = reduce(state, { type: 'pin', pinned: true })
  state = reduce(state, { type: 'drag', left: 10, top: 10 })
  assert.notEqual(state.dragged, null)
  assert.equal(followsSelection(state), false, 'a pinned panel never follows')

  state = reduce(state, { type: 'pin', pinned: false })
  // The caller also re-anchors, but the drag has to be released or the panel
  // would stay where it was dropped while claiming to follow.
  state = reduce(state, { type: 'undrag' })
  assert.equal(state.dragged, null)
  assert.equal(followsSelection(state), true, 'unpinning resumes following')
})

test('undrag on an already-following panel is a no-op reference', () => {
  const state = opened()
  assert.equal(reduce(state, { type: 'undrag' }), state)
})

test('an unpinned panel follows: a new anchor moves it, a pinned one keeps it', () => {
  const moved = { left: 40, top: 500, maxHeight: 540, origin: '50% 0%', flipped: false, clipped: false }

  const following = reduce(opened(), { type: 'anchor', anchor: moved })
  assert.equal(following.anchor?.top, 500, 'an unpinned panel must move with its passage')

  const pinned = reduce(
    reduce(opened(), { type: 'pin', pinned: true }),
    { type: 'anchor', anchor: moved },
  )
  // The reducer is a dumb recorder here; the freeze is enforced by the caller,
  // which must not dispatch this action for a pinned panel. What the state has to
  // guarantee is that the pin survives being poked.
  assert.equal(pinned.pinned, true)
})

test('a sub-pixel difference does not count as a change', () => {
  const start = opened()
  const jitter = reduce(start, {
    type: 'marks',
    rects: [{ left: 100.4, top: 180.2, right: 300, bottom: 196, width: 200, height: 16 }],
  })
  assert.equal(jitter, start)
})
