/**
 * Browser half of the Selection assistant bundle.
 *
 * A thin shell over four pieces that are each testable on their own:
 * `machine.ts` owns when the panel is open, `selection.ts` owns where it sits,
 * `api.ts` owns the wire, and `panel.ts` owns the pixels. This file wires them
 * to the slot's props and to the reader's gestures, and owns nothing else.
 *
 * The panel is portalled to `document.body` because it is `position: fixed` and
 * the composer dock it registers into is a scrolling, clipped container — a
 * box rendered in place would be cut off at the dock's edge.
 *
 * @module @lemonsleet/dsh-selection-assistant/client
 */
import { createElement as h, Fragment, useCallback, useEffect, useReducer, useRef } from 'react'
import { createPortal } from 'react-dom'
import { defaultTarget, detectScript, languageOfScript } from '../shared/language.ts'
import { MAX_CONTEXT_CHARS, MAX_TEXT_CHARS, CONFIRM_TEXT_CHARS, PANEL_WIDTH, type RunRequest } from '../shared/protocol.ts'
import { runAction, readHealth } from './api.ts'
import { AnswerCache, cacheKey, Generation } from './cache.ts'
import { NS, type Copy } from './dictionaries.ts'
import { en, zh } from './dictionaries.ts'
import {
  closesOnOutsidePress,
  followsSelection,
  initialState,
  isOpen,
  reduce,
  showsBubble,
  showsPanel,
  type Mode,
  type PanelAction,
  type PanelState,
} from './machine.ts'
import { Bubble } from './bubble.ts'
import { Mark } from './mark.ts'
import { Panel } from './panel.ts'
import { parseSuggestions } from './suggest.ts'
import {
  panelSize,
  place,
  placeBubble,
  readSelection,
  rectsOfRange,
  unionOf,
  viewportOf,
  type Box,
  type Placement,
  type Selection,
} from './selection.ts'

/** Every shipped dictionary, handed to `ctx.locale.register`. */
export const dictionaries: Record<string, Copy> = { zh, en }

/** Re-exported so the build can name the namespace it registers. */
export { NS }

/** The copy for a locale id, defaulting to Chinese for `zh-*`. */
export function copyOf(locale: string): Copy {
  return String(locale).toLowerCase().startsWith('zh') ? zh : en
}

/**
 * The reader's preferred language, named as a model instruction.
 *
 * This is the interface locale — the one language DSH actually stores as a user
 * preference (`locale.setLocale` is its only write path) — turned into the
 * language name the prompt asks for. Every answer the panel shows is written in
 * it: the explanation and the follow-up used to be ambiguous about this, and the
 * model resolved the ambiguity against the *selection*, so an English passage got
 * an English explanation for a Chinese reader.
 *
 * Mapped rather than passed through as a raw tag: "zh" is not a language a model
 * should have to interpret, and the panel ships dictionaries for exactly these
 * two. A tag with no dictionary falls back to English, matching `copyOf`.
 *
 * @param locale - the active interface locale id.
 * @returns the language name to put in the prompt.
 */
export function answerLanguageOf(locale: string): string {
  const tag = String(locale).toLowerCase()
  if (tag.startsWith('zh')) return 'Chinese'
  return 'English'
}

/** The session-side props the dock slot provides. */
interface DockProps {
  readonly t?: (key: string) => string
  readonly useSession?: (selector: (snapshot: SessionSnapshot) => boolean) => boolean
  readonly inputActions?: { insertQuote(text: string): boolean }
}

/** The slice of the session snapshot this panel reads. */
interface SessionSnapshot {
  readonly removed?: boolean
  readonly subagent?: { readonly address?: { readonly mode?: string } } | null
}

/** The client context members this plugin uses. */
interface ClientContext {
  readonly slots: {
    inject(slot: string, callback: () => () => void): () => void
    register(options: Record<string, unknown>, component: unknown): () => void
  }
  readonly locale: {
    register(namespace: string, dictionaries: Record<string, Copy>): () => void
    getLocale(): { active?: string }
  }
  effect(setup: () => () => void, label?: string): void
}

/** CommonJS-style build helper that fed the drag start type; kept structural. */
interface DragStartEvent {
  readonly clientX: number
  readonly clientY: number
  readonly button: number
  readonly target: unknown
}

/**
 * Build the dock component once.
 * @param ctx - Client root context owning this plugin's registrations.
 * @returns the React component registered into the composer dock.
 */
export function createAssistant(ctx: ClientContext) {
  return function SelectionAssistant(props: DockProps) {
    const [state, dispatch] = useReducer(reduce, undefined, initialState)
    const stateRef = useRef<PanelState>(state)
    stateRef.current = state

    const controller = useRef<AbortController | null>(null)
    /**
     * Answers already paid for, and the counter that invalidates in-flight work.
     *
     * Both exist for one reason (SPEC §12.7): a selection is easy to redo by
     * accident, and neither a repeated request nor a reply from a passage the
     * reader has left is worth paying for.
     */
    const answers = useRef(new AnswerCache())
    const generations = useRef(new Generation())
    const panel = useRef<HTMLDivElement | null>(null)
    const selection = useRef<Selection | null>(null)
    const timer = useRef<number | null>(null)

    // Copy follows the interface language. It is recomputed on every render
    // rather than memoized on a state field: the locale is a service value, not
    // React state, so a memo keyed on `phase` would freeze the copy of whichever
    // language happened to be active when that phase last changed.
    const copy = copyOf(ctx.locale.getLocale().active ?? 'zh')

    // The session must accept inserted text before Quote is offered: pushing a
    // quote into a read-only or disposed conversation would silently do nothing.
    const writable = props.useSession === undefined
      ? true
      : props.useSession(snapshot => snapshot.removed !== true
        && (snapshot.subagent === null || snapshot.subagent === undefined
          || snapshot.subagent.address?.mode === 'continuable'))

    /**
     * The panel's current size, or a stand-in before it has been measured.
     * @returns the size to plan a placement with.
     */
    const sizeOf = useCallback((): { width: number; height: number } => (
      panel.current === null ? { width: PANEL_WIDTH, height: 220 } : panelSize(panel.current)
    ), [])

    /** Place the panel against a selection. */
    const anchorOf = useCallback((next: Selection): Placement => (
      place(next.bounds, sizeOf(), viewportOf(document))
    ), [sizeOf])

    /** Adopt a selection: reset the answer side and open beside it. */
    const adopt = useCallback((next: Selection) => {
      selection.current = next
      // A new passage supersedes whatever was in flight. The generation bump also
      // aborts the request, which is the half that actually stops the charge —
      // ignoring a reply alone would still have paid for it (SPEC §12.7).
      generations.current.begin()
      dispatch({
        type: 'select',
        text: next.bounded,
        anchor: anchorOf(next),
        bounds: next.bounds,
        rects: next.rects,
      })
    }, [anchorOf])

    /** Read the live selection and show it, if there is one. */
    const pick = useCallback(() => {
      const next = readSelection(document, MAX_CONTEXT_CHARS)
      if (next === null) return
      adopt(next)
    }, [adopt])

    // The selection gesture. `selectionchange` is the debounced trigger because
    // it is the only signal a touch device also emits; `pointerup` and `keyup`
    // flush early so the panel does not lag behind a drag or Shift+arrow.
    useEffect(() => {
      const schedule = (): void => {
        if (timer.current !== null) window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => {
          timer.current = null
          if (stateRef.current.pinned) return
          pick()
        }, 120)
      }
      const onPointerUp = (event: PointerEvent): void => {
        const target = event.target
        // A press on either of our own surfaces is not a new selection. Without
        // this, releasing the mouse over a bubble button re-read the selection
        // and reset the panel the click was about to open.
        if (target instanceof Element && target.closest('.sa-panel, .sa-bubble') !== null) return
        // Let the browser finish committing the selection before reading it.
        window.setTimeout(schedule, 0)
      }
      const onKeyUp = (event: KeyboardEvent): void => {
        if (event.key === 'Shift' || event.shiftKey) schedule()
      }
      document.addEventListener('selectionchange', schedule)
      document.addEventListener('pointerup', onPointerUp)
      document.addEventListener('keyup', onKeyUp)
      return () => {
        document.removeEventListener('selectionchange', schedule)
        document.removeEventListener('pointerup', onPointerUp)
        document.removeEventListener('keyup', onKeyUp)
        if (timer.current !== null) window.clearTimeout(timer.current)
      }
    }, [pick])

    // An unpinned panel dismisses on an outside press, the way a popover does.
    useEffect(() => {
      if (!closesOnOutsidePress(state)) return
      const onPointerDown = (event: PointerEvent): void => {
        if (!closesOnOutsidePress(stateRef.current)) return
        const target = event.target
        if (!(target instanceof Element)) return
        // Both surfaces must be excluded, and this listener runs in the CAPTURE
        // phase on `document`, so it fires before any React handler. Excluding
        // only the panel meant a press on a bubble button closed the bubble
        // first and the click landed on nothing — the three actions appeared to
        // do nothing at all.
        if (target.closest('.sa-panel, .sa-bubble') !== null) return
        controller.current?.abort()
        dispatch({ type: 'close' })
      }
      document.addEventListener('pointerdown', onPointerDown, true)
      return () => document.removeEventListener('pointerdown', onPointerDown, true)
    }, [state.phase, state.pinned])

    // The panel and its highlight follow the passage while unpinned.
    //
    // Following is measured from the stored range, not from `getSelection()`:
    // clicking inside the panel to read an answer collapses the visible
    // selection, and a follow loop keyed on that would stop in its tracks. The
    // clone keeps pointing at the same words, so scroll and reflow both move it.
    useEffect(() => {
      if (!isOpen(state) || state.dragged !== null) return
      const follow = (): void => {
        const current = selection.current
        if (current === null || stateRef.current.dragged !== null) return
        const rects = rectsOfRange(current.range)
        if (rects.length === 0) return
        const bounds = unionOf(rects)
        if (bounds === null) return
        dispatch({ type: 'marks', rects })
        // A pinned panel freezes in place: the reader placed it deliberately and
        // moving it under their cursor is the one thing the pin exists to stop.
        // The highlight keeps tracking, because it reports where the passage is,
        // not where the panel is.
        if (!followsSelection(stateRef.current)) return
        dispatch({ type: 'anchor', anchor: place(bounds, sizeOf(), viewportOf(document)) })
      }
      window.addEventListener('resize', follow)
      document.addEventListener('scroll', follow, true)
      // Content above the panel changing height moves the passage without any
      // scroll or resize event, so the container itself is observed too.
      const observer = typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(follow)
      observer?.observe(document.body)
      return () => {
        window.removeEventListener('resize', follow)
        document.removeEventListener('scroll', follow, true)
        observer?.disconnect()
      }
    }, [state.phase, state.pinned, state.dragged, anchorOf])

    useEffect(() => () => { controller.current?.abort() }, [])

    /**
     * The `source|mode` pairs already requested for the current selection.
     *
     * A single string is not enough: toggling between two tabs would overwrite
     * the remembered key, so returning to the first tab would re-ask a question
     * whose answer is already cached — and overwrite it with a second, possibly
     * different, stream.
     */
    const requested = useRef<{ source: string; modes: Set<Mode> }>({ source: '', modes: new Set() })

    /** Forget every remembered request; a new selection starts a new set. */
    const resetRequested = (source: string): void => {
      if (requested.current.source !== source) {
        requested.current = { source, modes: new Set() }
      }
    }

    /**
     * Run one request for the current mode.
     *
     * `text` is passed in rather than read from the state ref: the trigger below
     * runs from an effect that may fire before the ref has caught up with the
     * render that caused it, and asking about the previous selection is worse
     * than asking twice.
     */
    const run = useCallback(async (
      action: 'translate' | 'explain' | 'ask',
      question = '',
      text = '',
    ) => {
      const current = selection.current
      const source = text !== '' ? text : stateRef.current.source
      if (source === '') {
        dispatch({ type: 'empty', message: copy.emptyBody })
        return
      }
      if (action === 'ask' && question.trim() === '') {
        dispatch({ type: 'notice', text: copy.noQuestion })
        return
      }

      controller.current?.abort()
      const scope = new AbortController()
      controller.current = scope
      // The panel is usually already in `loading` — that is what triggered this
      // call — so dispatching it again would be a no-op at best. It is only sent
      // when the run comes from somewhere else, such as a retry or a mode switch.
      if (stateRef.current.phase !== 'loading') dispatch({ type: 'loading' })
      // An explicit ask is the one request that must be allowed to run again on
      // the same passage; every other tab is guarded by the request cache.
      resetRequested(source)
      requested.current.modes.add(action)

      // The answer of a follow-up belongs to that turn alone: the reducer appends
      // deltas, so the previous turn's text must be dropped before the first one
      // arrives, or the second answer would start with the first one's words.
      const isFollowUp = action === 'ask'

      let outcome
      try {
        const script = detectScript(source)
        const uiLanguage = answerLanguageOf(ctx.locale.getLocale().active ?? 'zh')
        const request: RunRequest = {
          action,
          text: source.slice(0, MAX_TEXT_CHARS),
          context: current?.context ?? '',
          answerLanguage: uiLanguage,
          ...action === 'ask'
            ? { question, history: stateRef.current.history }
            : {},
          ...action === 'translate'
            ? {
                sourceLanguage: languageOfScript(script),
                targetLanguage: defaultTarget(languageOfScript(script), uiLanguage),
              }
            : {},
        }

        // SPEC §12.7: the same passage translated twice is one request. A term in
        // a document gets selected again and again, which makes this the largest
        // saving of the four controls — and a cache hit paints instantly.
        const key = cacheKey(request)
        const cached = answers.current.get(key)
        if (cached !== undefined) {
          // A cached follow-up still has to finish like a live one: the turn is
          // archived and the in-flight question cleared. Dispatching only
          // `delta`+`done` left the question stranded in `pending` — it stayed in
          // the thread forever and the next answer would have been drawn under a
          // turn that had already been answered.
          if (isFollowUp) dispatch({ type: 'pushed', question, answer: cached })
          else dispatch({ type: 'delta', text: cached })
          dispatch({ type: 'done' })
          return
        }

      // Track the text already dispatched for THIS call locally. Reading it back
      // from `stateRef.current.answer` is wrong: React batches dispatches, so two
      // deltas arriving in one tick both see the old answer and each dispatch an
      // overlapping slice. That duplicated whole phrases in the panel and pushed
      // the `<<<NOTE>>>` marker into the translation — exactly the screenshot bug.
      let painted = ''
      // Same accumulator for reasoning, for the same React-batching reason.
      let paintedReasoning = ''
      const generation = generations.current.value
      outcome = await runAction(request, accumulated => {
        // A reply from a superseded selection must not paint into the new one.
        if (!generations.current.isCurrent(generation)) return
        const delta = accumulated.slice(painted.length)
        if (delta === '') return
        painted = accumulated
        dispatch({ type: 'delta', text: delta })
      }, scope.signal, accumulatedReasoning => {
        if (!generations.current.isCurrent(generation)) return
        const delta = accumulatedReasoning.slice(paintedReasoning.length)
        if (delta === '') return
        paintedReasoning = accumulatedReasoning
        dispatch({ type: 'reasoning', text: delta })
      })

        if (outcome.ok && outcome.text !== '') answers.current.set(key, outcome.text)
        // A stale generation's outcome belongs to a passage nobody is looking at.
        if (!generations.current.isCurrent(generation)) return
      } catch (error) {
        // Anything thrown before or during the request becomes a visible failure.
        // Without this, an exception would leave the skeleton on screen forever,
        // which is exactly the symptom this guard exists to prevent.
        //
        // A throw from *this* code is a plugin bug, not a model failure, so it is
        // reported as such and echoed to the console. Labelling it `E_INTERNAL`
        // once sent a day of debugging at the model settings while the real cause
        // was a `useRef` used without `.current`.
        const detail = error instanceof Error && error.message !== ''
          ? error.message
          : String(error)
        console.error('[selection-assistant] request wiring threw:', error)
        dispatch({
          type: 'fail',
          message: `${copy.failedTitle}\n${detail}`,
          code: 'E_CLIENT',
        })
        return
      }

      if (scope.signal.aborted) {
        dispatch({ type: 'stop' })
        return
      }
      if (outcome.ok) {
        if (isFollowUp) {
          // Archive the finished turn and clear the live answer, so the next
          // question starts from an empty body with the history behind it.
          dispatch({ type: 'pushed', question, answer: outcome.text })
          dispatch({ type: 'done' })
        } else {
          dispatch({ type: 'done' })
        }
        return
      }
      // A transport failure carries the page's own URL facts, which are the only
      // way to tell a blocked scheme from a dead listener without DevTools.
      dispatch({
        type: 'fail',
        message: outcome.transport === undefined
          ? outcome.failure.message
          : `${outcome.failure.message}\n${outcome.transport}`,
        code: outcome.failure.code,
      })
    }, [ctx, copy])

    /**
     * Ask the Host for follow-up questions.
     *
     * Collected in full rather than streamed: three short lines are not worth a
     * per-token repaint, and a half-built list of buttons is worse than a hint.
     *
     * @param body - the question request, without its action.
     */
    const fetchSuggestions = useCallback(async (
      body: { text: string; context: string; locale: string; answerLanguage: string },
    ) => {
      dispatch({ type: 'suggesting' })
      try {
        const outcome = await runAction(
          { ...body, action: 'suggest' },
          () => undefined,
          new AbortController().signal,
        )
        if (!outcome.ok) {
          dispatch({ type: 'suggest-failed' })
          return
        }
        dispatch({ type: 'suggested', questions: parseSuggestions(outcome.text) })
      } catch {
        dispatch({ type: 'suggest-failed' })
      }
    }, [])

    /**
     * Fill the follow-up tab's empty thread with questions.
     *
     * Runs when the ask tab is first opened on a selection that has no
     * suggestions yet. It is a separate request from the answer because it must
     * arrive *before* the reader asks anything, and its result goes to
     * `suggestions` — never into the ask tab's answer cache, which is what once
     * made a freshly opened thread show a stale explanation.
     */
    useEffect(() => {
      if (state.mode !== 'ask' || state.phase === 'closed') return
      if (state.suggestions !== null || state.suggesting) return
      if (state.source === '') return
      const current = selection.current
      void fetchSuggestions({
        text: state.source,
        context: current?.context ?? '',
        locale: ctx.locale.getLocale().active ?? 'zh',
        answerLanguage: answerLanguageOf(ctx.locale.getLocale().active ?? 'zh'),
      })
    }, [state.mode, state.phase, state.source, state.suggestions, state.suggesting, ctx, copy, fetchSuggestions])

    /**
     * Start the work a tab switch asks for.
     *
     * A tab the reader opens for the first time has no cached answer, so the
     * reducer puts it in `loading` — and `loading` is this plugin's signal that a
     * request is owed. Without this effect that tab sat empty, showing nothing but
     * the source line: the state said "loading" and nobody was loading anything.
     *
     * The `requested` set is the guard, not the phase. `onPickMode` and a retry
     * both dispatch `open`/`loading` and then call `run` themselves, and `run`
     * records the mode before its first await, so by the time this effect runs the
     * mode is already claimed and it does nothing. A double request here would
     * mean paying twice for one answer.
     */
    useEffect(() => {
      if (state.phase !== 'loading') return
      if (state.mode === 'ask') return
      if (state.source === '') return
      if (requested.current.source === state.source
        && requested.current.modes.has(state.mode)) return
      void run(state.mode, '', state.source)
    }, [state.phase, state.mode, state.source, run])

    /**
     * Say why the panel cannot answer *before* the reader waits for a failure.
     *
     * The health route exists for exactly this and was never called, so a profile
     * with no resolvable model route produced a generic "unreachable" after a
     * round trip instead of "no model is selected" immediately. One GET per
     * selection, no model cost.
     *
     * Guarded to the `loading` phase on purpose, and that guard is load-bearing:
     * the bubble is the default result of a selection and must never be replaced
     * by a failure card (SPEC §12.3), and an answer that already arrived must not
     * be overwritten by a readiness check that raced it.
     */
    useEffect(() => {
      if (!showsPanel(state) || state.phase !== 'loading' || state.source === '') return
      const source = state.source
      const scope = new AbortController()
      void readHealth(scope.signal).then(snapshot => {
        if (scope.signal.aborted || snapshot === null) return
        if (snapshot.ok) return
        // Only report into a panel that is still waiting for this same passage.
        const now = stateRef.current
        if (now.phase !== 'loading' || now.source !== source) return
        // `reason` is the Host's own explanation of why no route resolves.
        const detail = snapshot.reason !== undefined && snapshot.reason !== ''
          ? snapshot.reason
          : !snapshot.llm
            ? 'the model service is not available in this build'
            : 'no model route resolves for this profile'
        dispatch({ type: 'fail', message: detail, code: 'E_NO_MODEL' })
      })
      return () => scope.abort()
    }, [state.phase, state.source])

    /** Retry reuses the failing mode; forget its request so it may run again. */
    const onRetryRequested = useCallback(() => {
      const { mode, question, source } = stateRef.current
      resetRequested(source)
      requested.current.modes.delete(mode)
      if (mode === 'ask') {
        // Retrying an ask needs the question it failed on, which the draft may
        // have lost to the failure; the history's last turn is the fallback.
        const asked = question.trim() !== ''
          ? question
          : stateRef.current.history.at(-1)?.question ?? ''
        if (asked === '') return
        // Same as the send path: the question rejoins the thread before the
        // request starts. Without this a retry showed a bare skeleton, so the
        // reader could not tell whether it was re-asking the question they meant.
        dispatch({ type: 'asking', question: asked })
        void run('ask', asked, source)
        return
      }
      void run(mode, '', source)
    }, [run])

    /** Copy text, confirming in place rather than with a toast. */
    const onCopy = useCallback((text: string) => {
      if (text === '') return
      void navigator.clipboard?.writeText(text).catch(() => undefined)
      dispatch({ type: 'notice', text: copy.copied })
      window.setTimeout(() => {
        if (stateRef.current.notice === copy.copied) dispatch({ type: 'notice', text: '' })
      }, 1400)
    }, [copy])

    /** Insert the selection into the composer as a quote. */
    const onQuote = useCallback(() => {
      const text = stateRef.current.source
      if (text === '' || props.inputActions === undefined) return
      if (!props.inputActions.insertQuote(text)) {
        dispatch({ type: 'notice', text: copy.notWritable })
        return
      }
      dispatch({ type: 'notice', text: copy.quoted })
      // A pinned panel stays: the reader pinned it to keep it in view, so
      // quoting one passage must not take it away.
      if (!stateRef.current.pinned) dispatch({ type: 'close' })
    }, [copy, props.inputActions])

    /** Submit the follow-up question. */
    const onSend = useCallback(() => {
      const { question, source } = stateRef.current
      if (question.trim() === '') {
        dispatch({ type: 'notice', text: copy.noQuestion })
        return
      }
      // The question joins the thread before the request starts, so the reader
      // sees their own words immediately and an answer area opens under them.
      // Waiting for `pushed` (end of the answer) left the thread empty for the
      // whole wait, which read as a swallowed question.
      dispatch({ type: 'asking', question })
      resetRequested(source)
      requested.current.modes.delete('ask')
      void run('ask', question, source)
    }, [run, copy])

    /**
     * Toggle the pin.
     *
     * Unpinning hands the panel back to its passage, which means dropping any
     * reader-dragged position too: a panel that stays where it was dropped while
     * claiming to follow would be worse than one that never moved.
     */
    const onTogglePin = useCallback(() => {
      const pinned = !stateRef.current.pinned
      dispatch({ type: 'pin', pinned })
      if (!pinned) {
        dispatch({ type: 'undrag' })
        const current = selection.current
        if (current !== null) {
          dispatch({ type: 'anchor', anchor: anchorOf(current) })
        }
      }
    }, [anchorOf])

    /**
     * Run a suggested question: put it in the thread and send it.
     *
     * It goes straight to `asking` rather than through the draft, for the same
     * reason a typed one does: the reader's question belongs in the thread the
     * moment it is asked. Filling the textarea instead left the sentence sitting
     * in the input box while the answer streamed above it.
     * @param question - the question from the capsule.
     */
    const onSuggest = useCallback((question: string) => {
      const source = stateRef.current.source
      dispatch({ type: 'asking', question })
      resetRequested(source)
      requested.current.modes.delete('ask')
      void run('ask', question, source)
    }, [run])

    /**
     * The bubble's one click: choose a mode, expand the panel, and — for the two
     * modes that have work to do immediately — make the single request.
     *
     * This is the only place a selection turns into a model call, and it always
     * carries an explicit mode, so there is no wasted first request on a guessed
     * default (SPEC §12.2).
     * @param mode - the action the reader picked.
     */
    const onPickMode = useCallback((mode: Mode) => {
      // A very long selection gets one confirmation before it is sent (SPEC
      // §12.7). The mode is remembered, so confirming resumes that exact work
      // rather than making the reader choose twice.
      if (mode !== 'ask' && stateRef.current.source.length > CONFIRM_TEXT_CHARS) {
        dispatch({ type: 'confirm', mode })
        return
      }
      dispatch({ type: 'open', mode })
      if (mode === 'ask') return
      void run(mode, '', stateRef.current.source)
    }, [run])

    /** The reader confirmed a long selection: resume the mode they chose. */
    const onConfirmSend = useCallback((mode: Mode) => {
      dispatch({ type: 'open', mode })
      void run(mode, '', stateRef.current.source)
    }, [run])

    /** Start a drag from the header. */
    const onDragStart = useCallback((event: DragStartEvent) => {
      if (event.button !== 0) return
      if (event.target instanceof Element
        && event.target.closest('button, textarea, input, select') !== null) return
      const origin = { x: event.clientX, y: event.clientY }
      const base = stateRef.current.dragged ?? stateRef.current.anchor ?? { left: 16, top: 80 }
      const onMove = (move: PointerEvent): void => {
        dispatch({
          type: 'drag',
          left: base.left + (move.clientX - origin.x),
          top: base.top + (move.clientY - origin.y),
        })
      }
      const onUp = (): void => {
        document.removeEventListener('pointermove', onMove)
        document.removeEventListener('pointerup', onUp)
      }
      document.addEventListener('pointermove', onMove)
      document.addEventListener('pointerup', onUp)
    }, [])

    if (!isOpen(state)) return null

    // The bubble phase renders the action strip only. This is the default result
    // of a selection now: four buttons, no request, no cost (SPEC §12.3).
    if (showsBubble(state)) {
      // Positioned from the *live* rectangles, the same ones the highlight uses,
      // so the strip keeps a constant offset from the words it belongs to on every
      // scroll. A position captured once at selection time would stay behind as
      // soon as the page moved, which reads as "dropped somewhere near" rather
      // than "attached".
      const viewport = viewportOf(document)
      const measured = state.bubbleSize
      const at = measured === null
        ? { left: (state.bounds?.right ?? 0) - 260, top: (state.bounds?.top ?? 0) - 40 }
        : placeBubble(state.markRects, measured, viewport)
      return createPortal(h(Fragment, null,
        h(Mark, { rects: state.markRects, pinned: false }),
        h(Bubble, {
          t: copy,
          left: at.left,
          top: at.top,
          // Until the width is measured the position is a guess, so the strip is
          // measured but not shown; the next render places it exactly.
          hidden: measured === null,
          onPick: onPickMode,
          canQuote: writable && props.inputActions !== undefined,
          // `onQuote` already closes an unpinned panel; a bubble is never pinned,
          // so it needs no second close here.
          onQuote,
          innerRef: (node: HTMLDivElement | null) => {
            if (node === null) return
            const next = { width: node.offsetWidth, height: node.offsetHeight }
            const current = stateRef.current.bubbleSize
            // Measuring runs on every render, so an equal size must not dispatch:
            // that would re-render, re-measure, and loop forever.
            if (current !== null
              && Math.abs(current.width - next.width) <= 1
              && Math.abs(current.height - next.height) <= 1) return
            dispatch({ type: 'bubble-size', size: next })
          },
        }),
      ), document.body)
    }

    // Past the bubble, the card is what shows. Named explicitly rather than
    // inferred from "not a bubble" so a future phase cannot silently fall through
    // into rendering the panel.
    if (!showsPanel(state)) return null

    const element = h(Panel, {
      state,
      t: copy,
      dispatch,
      canQuote: writable && props.inputActions !== undefined,
      onCopy,
      onQuote,
      onRetry: onRetryRequested,
      onSend,
      onTogglePin,
      onSuggest,
      onStart: onPickMode,
      onConfirmSend: onConfirmSend,
      // Recomputed per render from the same inputs the request uses, so the
      // metadata line states the language that was actually asked for.
      targetLanguage: defaultTarget(
        languageOfScript(detectScript(state.source)),
        answerLanguageOf(ctx.locale.getLocale().active ?? 'zh'),
      ),
      onDragStart,
      onMeasure: (node: HTMLElement) => {
        panel.current = node as unknown as HTMLDivElement
        const current = selection.current
        if (current === null || stateRef.current.pinned || stateRef.current.dragged !== null) return
        const next = anchorOf(current)
        const previous = stateRef.current.anchor
        // Only re-place when the panel's height actually changed the *cap*. The
        // measure runs on every render, so comparing the whole placement would
        // dispatch on a one-pixel rounding difference and loop.
        if (previous === null || next.maxHeight !== previous.maxHeight
          || next.top !== previous.top || next.left !== previous.left) {
          dispatch({ type: 'anchor', anchor: next })
        }
      },
    })

    return createPortal(h(Fragment, null,
      h(Mark, {
        // While the panel follows the selection, the live selection already
        // paints itself; drawing our own wash on top would double the colour.
        // The mark is what keeps the anchor visible once the reader has focused
        // the panel or scrolled, so it is drawn whenever the panel is open.
        rects: state.markRects,
        pinned: state.pinned,
      }),
      element,
    ), document.body)
  }
}

/** Re-exported so the build can name the state type it renders. */
export type { PanelAction, PanelState }
