/**
 * Panel state machine.
 *
 * Every rule about *when* the panel is open, what it is showing, and whether a
 * gesture may replace that answer lives here, deliberately apart from React.
 * The reducer is pure: the same action sequence produces the same state, which
 * is what makes "closing never loses the selection", "a pinned panel keeps its
 * text", and "a failure keeps the source line" testable without a DOM.
 *
 * @module @lemonsleet/dsh-selection-assistant/client/machine
 */
import type { Action, ErrorCode, HistoryTurn } from '../shared/protocol.ts'
import type { Box, Placement } from './selection.ts'

/**
 * What the panel is doing.
 *
 * `bubble` is the new default and the reason this machine exists: a completed
 * selection produces the three-action bubble and nothing else. No request, no
 * cost, no guess — the click that follows is what decides both *whether* to
 * spend and *which* mode to spend on (SPEC §12.3).
 */
export type Phase = 'closed' | 'bubble' | 'idle' | 'loading' | 'ready' | 'failed' | 'empty' | 'confirm'

/** Which of the three modes the segmented control shows. */
export type Mode = Action

/** What one mode has produced so far. */
export interface ModeResult {
  readonly phase: Phase
  readonly answer: string
  /**
   * The model's thinking, streamed before the answer on reasoning routes.
   *
   * Kept per-mode like `answer`: a reader who switches to the explain tab while
   * the translate tab is still thinking should not lose what was painted, and a
   * tab returned to should show the thinking that led to its answer.
   */
  readonly reasoning: string
  readonly failure: string
  readonly failureCode: ErrorCode | string
}

/** Everything the panel draws, in one value. */
export interface PanelState {
  readonly phase: Phase
  readonly mode: Mode
  /**
   * Per-mode results.
   *
   * Switching modes must not throw away what the other tabs already answered: a
   * reader comparing a translation against an explanation is the whole reason the
   * three modes share one panel. Each tab keeps its own result here, and `answer`
   * below mirrors whichever one is active.
   */
  readonly results: Readonly<Partial<Record<Mode, ModeResult>>>
  /** The source line: kept across a failure so a retry is visibly the same job. */
  readonly source: string
  /** What the model produced, or the half answer a stopped stream left behind. */
  readonly answer: string
  /**
   * The model's thinking, streamed while a reasoning route thinks before it
   * answers. Shown dimmed and apart from the answer; empty for non-reasoning
   * routes, in which case the panel never renders a thinking block.
   */
  readonly reasoning: string
  /** True while tokens are still arriving, so the caret blinks. */
  readonly streaming: boolean
  /** A terminal failure, already translated into a sentence. */
  readonly failure: string
  /** The error code behind {@link failure}, so the panel can tailor the advice. */
  readonly failureCode: ErrorCode | string
  /** Non-fatal notices: "copied", "no selection", "nothing to ask". */
  readonly notice: string
  /** The follow-up draft. */
  readonly question: string
  /**
   * The follow-up question whose answer is still arriving.
   *
   * The reader's question has to appear in the thread the moment they press send,
   * not when the answer finishes: `pushed` only fires at the end, so the whole
   * wait used to show nothing but the draft in the box — which reads as "my
   * question went nowhere". This field is that in-flight turn; `pushed` folds it
   * into {@link history} and clears it.
   */
  readonly pending: string
  /** Finished follow-up turns, kept so a third question still has context. */
  readonly history: readonly HistoryTurn[]
  /** Detached from the selection: outside clicks no longer close the panel. */
  readonly pinned: boolean
  /** Reader-dragged position; when set the panel ignores the anchor. */
  readonly dragged: { readonly left: number; readonly top: number } | null
  /** The selection the panel is answering about, for re-anchoring. */
  readonly anchor: Placement | null
  /** The selection's box, so a resize can re-place without re-reading the DOM. */
  readonly bounds: Box | null
  /** Selection's rectangles, drawn as a highlight while the panel is open. */
  readonly markRects: readonly Box[]
  /**
   * The action strip's measured size, or `null` before it has been measured.
   *
   * The bubble's position is a pure function of this and {@link markRects}, so it
   * is not stored: `markRects` is already updated on every scroll by the follow
   * loop, and deriving the placement from the same measurement the highlight uses
   * is what makes the buttons and the wash move as one piece. The size has to be
   * measured rather than assumed because the strip's width depends on the label
   * language and the labels themselves are translated.
   */
  readonly bubbleSize: { readonly width: number; readonly height: number } | null
  /**
   * Questions for the empty follow-up thread.
   *
   * Held apart from `results` on purpose: they are not an answer, and mixing them
   * into the ask tab's cache is what once made a freshly opened follow-up tab
   * show a stale explanation. `null` means "not asked yet".
   */
  readonly suggestions: readonly string[] | null
  /** True while the suggestion request is in flight, so the thread shows a hint. */
  readonly suggesting: boolean
}

/** Actions the panel dispatches. */
export type PanelAction =
  | {
      readonly type: 'select'
      readonly text: string
      readonly anchor: Placement
      readonly bounds: Box
      readonly rects: readonly Box[]
    }
  | { readonly type: 'loading' }
  /**
   * Expand the bubble into the panel on one mode.
   *
   * This is the click that spends: it names the mode, so the panel never lands on
   * a guess and no request is made for a mode the reader did not ask for.
   */
  | { readonly type: 'open'; readonly mode: Mode }
  /**
   * The selection is long enough that sending needs a click first.
   *
   * It carries the mode the reader already chose, so confirming resumes exactly
   * that work instead of asking them to choose again.
   */
  | { readonly type: 'confirm'; readonly mode: Mode }
  | { readonly type: 'delta'; readonly text: string }
  | { readonly type: 'reasoning'; readonly text: string }
  | { readonly type: 'done' }
  | { readonly type: 'fail'; readonly message: string; readonly code: ErrorCode | string }
  | { readonly type: 'stop' }
  | { readonly type: 'mode'; readonly mode: Mode }
  | { readonly type: 'question'; readonly text: string }
  /** The reader pressed send: the question joins the thread before any token. */
  | { readonly type: 'asking'; readonly question: string }
  | { readonly type: 'pushed'; readonly question: string; readonly answer: string }
  | { readonly type: 'notice'; readonly text: string }
  | { readonly type: 'pin'; readonly pinned: boolean }
  | { readonly type: 'drag'; readonly left: number; readonly top: number }
  | { readonly type: 'undrag' }
  | { readonly type: 'anchor'; readonly anchor: Placement }
  | { readonly type: 'marks'; readonly rects: readonly Box[] }
  | {
      /**
       * Record the action strip's measured size.
       *
       * Its position is derived from this and the selection rectangles rather than
       * dispatched, so one measurement survives every scroll: the follow loop only
       * has to report where the words are, and the buttons keep a constant offset
       * from them without a second source of truth to fall out of sync.
       */
      readonly type: 'bubble-size'
      readonly size: { readonly width: number; readonly height: number }
    }
  | { readonly type: 'suggesting' }
  | { readonly type: 'suggested'; readonly questions: readonly string[] }
  | { readonly type: 'suggest-failed' }
  | { readonly type: 'close' }
  | { readonly type: 'empty'; readonly message: string }

/**
 * The initial state: closed, unpinned, nothing answered.
 * @returns a fresh state object.
 */
export function initialState(): PanelState {
  return {
    phase: 'closed',
    mode: 'translate',
    results: {},
    source: '',
    answer: '',
    reasoning: '',
    streaming: false,
    failure: '',
    failureCode: '',
    notice: '',
    question: '',
    pending: '',
    history: [],
    pinned: false,
    dragged: null,
    anchor: null,
    bounds: null,
    markRects: [],
    bubbleSize: null,
    suggestions: null,
    suggesting: false,
  }
}

/**
 * Adopt a new selection and open the panel on it.
 *
 * A pinned panel keeps the text the reader pinned it with: re-selecting
 * elsewhere while reading a fixed explanation must not yank it away.
 *
 * The panel opens on the translate tab but **idle**, not loading: a selection is
 * a question the reader has not asked yet, and firing a model call on every
 * selection (including the accidental ones) burns tokens for answers nobody read.
 * The idle state is what the Translate button exists to leave.
 *
 * @param state - current state.
 * @param action - the selection to adopt.
 * @returns the next state.
 */
function select(state: PanelState, action: Extract<PanelAction, { type: 'select' }>): PanelState {
  if (action.text === '') return state
  if (state.pinned) return state
  return {
    ...initialState(),
    // A completed selection produces the bubble and nothing else. Nothing is
    // requested and no mode is chosen: the reader's click does both (SPEC §12.3).
    phase: 'bubble',
    source: action.text,
    streaming: false,
    anchor: action.anchor,
    bounds: action.bounds,
    markRects: action.rects,
    // The strip's own size carries over: its four buttons and their labels are the
    // same for every selection, so re-measuring would only blank it for a frame.
    bubbleSize: state.bubbleSize,
  }
}

/**
 * Record the active mode's result.
 *
 * A single place writes into `results`, so the mirrored top-level fields can
 * never disagree with the cache for the mode being shown.
 * @param state - current state.
 * @param patch - fields to merge into this mode's result.
 * @returns the next state.
 */
function record(
  state: PanelState,
  patch: Partial<ModeResult>,
): PanelState {
  const current = state.results[state.mode] ?? {
    phase: 'loading', answer: '', reasoning: '', failure: '', failureCode: '',
  }
  const next: ModeResult = { ...current, ...patch }
  const results = { ...state.results, [state.mode]: next }
  return {
    ...state,
    results,
    phase: next.phase,
    answer: next.answer,
    reasoning: next.reasoning,
    failure: next.failure,
    failureCode: next.failureCode,
  }
}

/**
 * Apply one action.
 * @param state - current state.
 * @param action - a discriminated action object.
 * @returns the next state; unknown actions return the same reference.
 */
export function reduce(state: PanelState, action: PanelAction): PanelState {
  switch (action.type) {
    case 'select':
      return select(state, action)
    case 'confirm':
      // Waiting on the reader, deliberately not loading: nothing is in flight and
      // no skeleton belongs on screen while the question is "send this at all?".
      return {
        ...state,
        mode: action.mode,
        notice: '',
        streaming: false,
        phase: 'confirm',
        answer: '',
        reasoning: '',
        failure: '',
        failureCode: '',
      }
    case 'open':
      // The bubble became a panel on a chosen mode. `ask` opens idle because it
      // has no question yet; the other two open loading, because the click *is*
      // the request.
      //
      // `idle` for translate and explain is now unreachable by design — the panel
      // is never shown without a mode already chosen — but the phase still exists
      // for `ask`, and a tab switch to an unanswered tab lands there too.
      return {
        ...state,
        mode: action.mode,
        notice: '',
        streaming: action.mode !== 'ask',
        phase: action.mode === 'ask' ? 'idle' : 'loading',
        answer: '',
        reasoning: '',
        failure: '',
        failureCode: '',
        // A fresh open is a fresh session: an in-flight question from the
        // previous one belongs to a thread this panel no longer shows.
        pending: '',
      }
    case 'loading':
      if (state.phase === 'closed') return state
      return {
        ...record(state, { phase: 'loading', answer: '', reasoning: '', failure: '', failureCode: '' }),
        streaming: true,
        notice: '',
      }
    case 'reasoning':
      // Thinking tokens arrive before the answer on a reasoning route. Accepted
      // in the same phases as `delta` so the panel paints the thinking live
      // instead of sitting on a skeleton until the answer bursts in.
      if (state.phase !== 'loading' && state.phase !== 'ready') return state
      return {
        ...record(state, { phase: 'ready', reasoning: state.reasoning + action.text }),
        streaming: true,
      }
    case 'delta':
      if (state.phase !== 'loading' && state.phase !== 'ready') return state
      return {
        ...record(state, { phase: 'ready', answer: state.answer + action.text }),
        streaming: true,
      }
    case 'done':
      if (state.phase === 'closed') return state
      return { ...record(state, { phase: 'ready' }), streaming: false }
    case 'fail': {
      if (state.phase === 'closed') return state
      // A failed follow-up puts its question back in the draft. The thread is
      // replaced by the failure block, so leaving the question only in `pending`
      // would hide it — and retry, which reads the draft first, would then have
      // nothing to resend.
      const restore = state.mode === 'ask' && state.pending !== ''
        ? { question: state.pending, pending: '' }
        : {}
      return {
        ...record(state, {
          phase: 'failed',
          failure: action.message,
          failureCode: action.code,
        }),
        ...restore,
        streaming: false,
      }
    }
    case 'stop': {
      // A stopped answer is kept, marked by the notice rather than replaced:
      // throwing away the half paragraph the reader already read is worse than
      // letting them see where it broke off.
      if (state.phase === 'closed') return state
      // A stopped follow-up hands its question back like a failure does: the
      // thread is gone, so the question has to live somewhere the reader can see
      // and resend it.
      const restore = state.mode === 'ask' && state.pending !== ''
        ? { question: state.pending, pending: '' }
        : {}
      return {
        ...record(state, { phase: state.answer === '' ? 'failed' : 'ready' }),
        ...restore,
        streaming: false,
      }
    }
    case 'mode': {
      if (state.mode === action.mode) return state
      // Switching tabs restores that tab's own result. An unanswered tab is
      // `idle` rather than `loading`, and a `loading` phase is what asks the
      // caller to make the request — so a tab the reader opened for the first time
      // shows a skeleton and starts its own work instead of an empty body with
      // nothing but the source line.
      //
      // `ask` stays idle on purpose: it has no question yet, and asking one is the
      // reader's next move, not this click's.
      const cached = state.results[action.mode]
      const unanswered = cached === undefined && action.mode !== 'ask'
      return {
        ...state,
        mode: action.mode,
        notice: '',
        streaming: unanswered,
        phase: cached?.phase ?? (unanswered ? 'loading' : 'idle'),
        answer: cached?.answer ?? '',
        reasoning: cached?.reasoning ?? '',
        failure: cached?.failure ?? '',
        failureCode: cached?.failureCode ?? '',
      }
    }
    case 'question':
      return { ...state, question: action.text }
    case 'asking': {
      // The send gesture, before the first token. The draft empties and the
      // question moves into `pending`, which the thread renders as the reader's
      // bubble with the answer area under it. Waiting for `pushed` (which only
      // fires when the answer is complete) left the thread blank for the entire
      // request, so a slow answer looked like a swallowed question.
      //
      // It enters `loading` itself rather than leaving that to the caller: the
      // send gesture *is* the request, and a phase left at `idle` would drop the
      // first deltas (`delta` only accepts `loading`/`ready`) — the answer would
      // arrive to a panel that refused to paint it.
      const asked = action.question.trim()
      if (asked === '') return state
      return {
        ...record(state, { phase: 'loading', answer: '', reasoning: '', failure: '', failureCode: '' }),
        pending: asked,
        question: '',
        streaming: true,
        notice: '',
      }
    }
    case 'pushed': {
      // The finished turn moves into the history and the live answer clears, so
      // the next follow-up starts from an empty body. Without the clear, the
      // second answer would be appended to the first one's text.
      //
      // `pending` is cleared too: the turn is in `history` now, and leaving it
      // set would draw the same question twice — once as the in-flight bubble and
      // once as the archived one.
      const pushed = {
        ...state,
        history: [...state.history, { question: action.question, answer: action.answer }].slice(-6),
        question: '',
        pending: '',
      }
      return {
        ...record(pushed, { phase: 'ready', answer: '', reasoning: '', failure: '', failureCode: '' }),
        streaming: false,
      }
    }
    case 'notice':
      return { ...state, notice: action.text }
    case 'pin':
      return { ...state, pinned: action.pinned }
    case 'drag':
      return { ...state, dragged: { left: action.left, top: action.top } }
    case 'undrag':
      // Releasing the drag hands the panel back to its passage. Without this the
      // panel would stay where it was dropped forever, which reads as "the pin is
      // broken" to anyone who moved it and then unpinned.
      return state.dragged === null ? state : { ...state, dragged: null }
    case 'anchor':
      return { ...state, anchor: action.anchor }
    case 'bubble-size': {
      // Same rule as the highlight: an unchanged size returns the state by
      // reference, so a re-render that measures the same strip costs nothing.
      const current = state.bubbleSize
      if (current !== null
        && Math.abs(current.width - action.size.width) <= 1
        && Math.abs(current.height - action.size.height) <= 1) {
        return state
      }
      return { ...state, bubbleSize: action.size }
    }
    case 'marks': {
      // The highlight lives in viewport coordinates, so a scroll has to redraw it
      // or it drifts away from the words it is supposed to mark. An equal list is
      // returned by reference so an unrelated scroll costs no re-render.
      if (sameRects(state.markRects, action.rects)) return state
      return { ...state, markRects: action.rects }
    }
    case 'suggesting':
      return state.suggesting ? state : { ...state, suggesting: true }
    case 'suggested':
      return { ...state, suggestions: action.questions, suggesting: false }
    case 'suggest-failed':
      // Falling back to no questions is deliberate: the chips are a shortcut, and
      // an error banner in an otherwise empty thread would be noise.
      return { ...state, suggestions: [], suggesting: false }
    case 'empty':
      return {
        ...record(state, { phase: 'empty', answer: '', reasoning: '', failure: '', failureCode: '' }),
        streaming: false,
        notice: action.message,
        pending: '',
      }
    case 'close':
      // Closing only hides: the text stays in state so re-selecting the same
      // passage reopens instantly, and the source line survives a retry.
      //
      // It also ends the pinned session, and that is not cosmetic: `select`
      // ignores new selections while pinned (a pin freezes the passage it was
      // taken on), so a closed panel that kept its pin would never open again.
      if (state.phase === 'closed') return state
      return { ...state, phase: 'closed', streaming: false, pinned: false, dragged: null }
    default:
      return state
  }
}

/** True when both lists describe the same rectangles, within a pixel. */
function sameRects(a: readonly Box[], b: readonly Box[]): boolean {
  if (a === b) return true
  if (a.length !== b.length) return false
  for (let index = 0; index < a.length; index += 1) {
    const left = a[index]
    const right = b[index]
    if (left === undefined || right === undefined) return false
    if (Math.abs(left.left - right.left) > 1 || Math.abs(left.top - right.top) > 1
      || Math.abs(left.width - right.width) > 1 || Math.abs(left.height - right.height) > 1) {
      return false
    }
  }
  return true
}

/** True when the panel should render at all. */
export function isOpen(state: PanelState): boolean {
  return state.phase !== 'closed'
}

/**
 * True when the full panel is showing rather than the action bubble.
 *
 * The bubble and the panel are two different surfaces: the bubble is a strip of
 * three buttons beside the selection, the panel is the card with tabs. Keeping
 * this distinct from {@link isOpen} is what lets the bubble exist without
 * dragging the whole card onto the page.
 * @param state - current state.
 * @returns true when the card should render.
 */
export function showsPanel(state: PanelState): boolean {
  return isOpen(state) && state.phase !== 'bubble'
}

/**
 * True when the three-action bubble should render.
 * @param state - current state.
 * @returns true only in the bubble phase.
 */
export function showsBubble(state: PanelState): boolean {
  return state.phase === 'bubble'
}

/** True when a request may still deliver tokens into this state. */
export function isStreaming(state: PanelState): boolean {
  return state.streaming && (state.phase === 'loading' || state.phase === 'ready')
}

/**
 * Whether an outside press should close the panel.
 * @param state - current state.
 * @returns true only for an open, unpinned panel.
 */
export function closesOnOutsidePress(state: PanelState): boolean {
  return isOpen(state) && !state.pinned
}

/**
 * Whether the panel follows its selection while the page scrolls.
 * @param state - current state.
 * @returns true when the panel is anchored and not pinned or dragged.
 */
export function followsSelection(state: PanelState): boolean {
  return isOpen(state) && !state.pinned && state.dragged === null && state.bounds !== null
}

/** The character-count chip shown beside the source line. */
export function countLabel(
  text: string,
  unit: { readonly word: string; readonly char: string; readonly wordOne: string; readonly charOne: string },
): string {
  const han = (text.match(/[\u3400-\u4dbf\u4e00-\u9fff]/gu) ?? []).length
  if (han > 0) return `${han} ${han === 1 ? unit.charOne : unit.char}`
  const words = text.trim().split(/\s+/u).filter(Boolean).length
  return `${words} ${words === 1 ? unit.wordOne : unit.word}`
}
