/**
 * The panel itself.
 *
 * A controlled view: every decision about *when* the panel is open lives in
 * `machine.ts`, and everything about *where* it sits lives in `selection.ts`.
 * This component renders that state and turns gestures into actions, which is
 * the only job it is allowed to have — the two earlier defects in this feature
 * area (a closed panel that never reopened, a pinned panel that still closed)
 * were both caused by a component owning a rule that belonged to the machine.
 *
 * @module @lemonsleet/dsh-selection-assistant/client/panel
 */
import { createElement as h, useCallback, useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { detectScript, languageOfScript } from '../shared/language.ts'
import type { Copy } from './dictionaries.ts'
import {
  ICON_ALERT,
  ICON_ASK,
  ICON_CLOSE,
  ICON_COPY,
  ICON_EXPLAIN,
  ICON_PIN,
  ICON_QUOTE,
  ICON_SEND,
  ICON_SPEAK,
  ICON_TRANSLATE,
} from './icons.ts'
import { countLabel, type Mode, type PanelAction, type PanelState } from './machine.ts'
import { suggestKind } from './suggest.ts'
import { tidyAnswer } from './text.ts'
import { splitTranslation } from './translate.ts'

/** The pointer facts a drag needs, taken from a React pointer event. */
export interface DragStart {
  readonly clientX: number
  readonly clientY: number
  readonly button: number
  readonly target: unknown
}

/** What the panel needs from its owner. */
export interface PanelProps {
  readonly state: PanelState
  readonly t: Copy
  readonly dispatch: (action: PanelAction) => void
  readonly canQuote: boolean
  readonly onCopy: (text: string) => void
  readonly onQuote: () => void
  readonly onRetry: () => void
  readonly onSend: () => void
  readonly onTogglePin: () => void
  /**
   * A suggested question was clicked. The panel fills the draft and sends in one
   * step: clicking a question means "answer this", not "put these words in a box".
   */
  readonly onSuggest: (question: string) => void
  /**
   * Start the current tab's work. The panel opens idle on every selection, and
   * this is the button that leaves that state — the only thing that spends tokens.
   */
  /**
   * Start the current tab's work. The panel never opens without a chosen mode
   * any more, so this is only reachable from a mode switch to an unanswered tab.
   */
  readonly onStart: (mode: Mode) => void
  /** Confirm sending a selection long enough to warrant a second look. */
  readonly onConfirmSend: (mode: Mode) => void
  /**
   * The language a translation was requested in, for the metadata line.
   *
   * Passed in rather than sampled from the answer: a Chinese translation with an
   * English gloss inside it used to be labelled "English".
   */
  readonly targetLanguage: string
  readonly onDragStart: (event: DragStart) => void
  /** The measured size, reported back so placement can react to content. */
  readonly onMeasure: (element: HTMLElement) => void
}

/** Mode button metadata, in segmented-control order. */
const MODES: ReadonlyArray<{ readonly mode: Mode; readonly icon: string; readonly label: keyof Copy['modes'] }> = [
  { mode: 'translate', icon: ICON_TRANSLATE, label: 'translate' },
  { mode: 'explain', icon: ICON_EXPLAIN, label: 'explain' },
  { mode: 'ask', icon: ICON_ASK, label: 'ask' },
]

/**
 * Render the panel.
 * @param props - state, copy, and the callbacks the owner wires to the Host.
 * @returns the panel element.
 */
export function Panel(props: PanelProps): ReactElement {
  const { state, t, dispatch, canQuote } = props
  const root = useRef<HTMLDivElement | null>(null)
  const input = useRef<HTMLTextAreaElement | null>(null)
  const body = useRef<HTMLDivElement | null>(null)
  const [speaking, setSpeaking] = useState(false)

  // The panel is measured after every render that can change its height, so a
  // long answer flips or shrinks instead of running off the viewport.
  useEffect(() => {
    if (root.current !== null) props.onMeasure(root.current)
  })

  // Focus lands on the panel, never on the page behind it: an open panel that
  // steals the reader's caret is worse than one that needs a click.
  useEffect(() => {
    root.current?.focus({ preventScroll: true })
  }, [])

  // Entering Ask mode puts the caret where the reader is about to type.
  useEffect(() => {
    if (state.mode === 'ask' && state.phase !== 'empty') {
      input.current?.focus({ preventScroll: true })
    }
  }, [state.mode, state.phase])

  // A streaming answer grows past the body's height. Keeping it pinned to the
  // bottom is what makes the tokens readable without the reader dragging the
  // scrollbar — panel.html does the same in its ask timer.
  useEffect(() => {
    if (!state.streaming) return
    const node = body.current
    if (node !== null) node.scrollTop = node.scrollHeight
  }, [state.answer, state.streaming, state.history.length])

  const heading = useRef<number | null>(null)

  const speak = useCallback(() => {
    const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined
    if (synth === undefined) return
    if (speaking) {
      synth.cancel()
      setSpeaking(false)
      return
    }
    const text = state.answer !== '' ? state.answer : state.source
    if (text === '') return
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.onend = () => setSpeaking(false)
    utterance.onerror = () => setSpeaking(false)
    synth.cancel()
    synth.speak(utterance)
    setSpeaking(true)
    heading.current = null
  }, [speaking, state.answer, state.source])

  // A closing panel must stop talking: a disembodied voice after the box is
  // gone is the worst possible failure mode for a read-aloud control.
  useEffect(() => {
    if (state.phase !== 'closed' || !speaking) return
    window.speechSynthesis?.cancel()
    setSpeaking(false)
  }, [state.phase, speaking])

  useEffect(() => () => { window.speechSynthesis?.cancel() }, [])

  const onKeyDown = useCallback((event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.stopPropagation()
      dispatch({ type: 'close' })
      return
    }
    if (event.key === 'Tab') {
      trap(event, root.current)
      return
    }
    // Mode shortcuts only when the caret is not in the follow-up box, where
    // typing a digit must stay typing a digit.
    const target = event.target
    if (target instanceof HTMLTextAreaElement) return
    if (event.key === '1') dispatch({ type: 'mode', mode: 'translate' })
    if (event.key === '2') dispatch({ type: 'mode', mode: 'explain' })
    if (event.key === '3') dispatch({ type: 'mode', mode: 'ask' })
  }, [dispatch])

  // Whether any tokens are still arriving; the caret and the auto-scroll both
  // read this.
  const busy = state.streaming

  // The ask thread is different from the other tabs: a finished turn moves its
  // text into `history` and clears `answer` (see the `pushed` action). Testing
  // only `answer !== ''` therefore hid the entire conversation after a successful
  // follow-up, and hid the streaming text at the start of a new one — the panel
  // showed a skeleton where the answer should have been growing. The thread must
  // render whenever there is history, a question in flight, or a live answer.
  const askThread = state.mode === 'ask'
    && (state.history.length > 0 || state.pending !== '' || state.answer !== '' || busy)
  const hasAnswer = state.answer !== '' || askThread
  // Thinking is a *state*, not content: the model's reasoning is deliberately
  // never rendered (D-013). All the panel shows while it thinks is the live
  // streaming indicator, so the reader can tell "still working" from "stuck"
  // without reading a wall of half-formed deliberation.
  //
  // Two phases count. `ready` means a token has arrived (the answer has not), so
  // the model is definitely working. `loading` means nothing has arrived yet —
  // which for translate/explain is the skeleton's job, but for a follow-up it is
  // the moment right after send, and there the indicator belongs under the
  // question that was just asked: an empty box with no sign of life is exactly
  // what made a slow answer look like a swallowed question.
  const thinking = busy && state.answer === ''
    && (state.phase === 'ready' || (state.phase === 'loading' && state.pending !== ''))

  // Read-aloud is offered only where the browser has it; a dead button in the
  // footer costs attention every time the panel opens.
  const speech = typeof window !== 'undefined' && 'speechSynthesis' in window

  return h('div', {
    ref: root,
    className: 'sa-panel',
    role: 'dialog',
    'aria-modal': 'false',
    'aria-label': t.title,
    tabIndex: -1,
    'data-closing': state.phase === 'closed' ? 'true' : 'false',
    style: styleOf(state),
    onKeyDown,
  },
  // The drag handle spans the header's top edge but stays out of the way of
  // the mode buttons: pressing a button must never start a drag.
  h('div', {
    className: 'sa-grip',
    'aria-hidden': 'true',
    onPointerDown: (event: PointerEvent) => props.onDragStart({
      clientX: event.clientX,
      clientY: event.clientY,
      button: event.button,
      target: event.target,
    }),
  }),
  h('div', { className: 'sa-head' },
    h('div', { className: 'sa-modes', role: 'tablist', 'aria-label': t.title },
      ...MODES.map(({ mode, icon, label }) => h('button', {
        key: mode,
        type: 'button',
        className: 'sa-mode',
        role: 'tab',
        'aria-selected': state.mode === mode ? 'true' : 'false',
        title: t.modes[label],
        onClick: () => dispatch({ type: 'mode', mode }),
      }, h('span', { dangerouslySetInnerHTML: { __html: icon } }), h('span', null, t.modes[label]))),
    ),
    h('div', { className: 'sa-head-end' },
      h('button', {
        type: 'button',
        className: 'sa-icon',
        'aria-pressed': state.pinned ? 'true' : 'false',
        'aria-label': state.pinned ? t.unpin : t.pin,
        title: state.pinned ? t.unpin : t.pin,
        onClick: props.onTogglePin,
      }, h('span', { dangerouslySetInnerHTML: { __html: ICON_PIN } })),
      h('button', {
        type: 'button',
        className: 'sa-icon',
        'aria-label': t.close,
        title: t.close,
        onClick: () => dispatch({ type: 'close' }),
      }, h('span', { dangerouslySetInnerHTML: { __html: ICON_CLOSE } })),
    ),
  ),
  h('div', { className: 'sa-source' },
    h('div', { className: 'sa-source-text', title: state.source },
      h('mark', null, state.source)),
    h('span', { className: 'sa-chip' }, countLabel(state.source, { word: t.unitWord, char: t.unitChar, wordOne: t.unitWordOne, charOne: t.unitCharOne })),
  ),
  h('div', { className: 'sa-body', tabIndex: -1, ref: body }, ...bodyOf(props, busy, hasAnswer, thinking)),
  h('div', { className: 'sa-foot' },
    speech
      ? h('button', {
          type: 'button',
          className: 'sa-btn',
          title: speaking ? t.speakStop : t.speak,
          disabled: state.answer === '' && state.source === '',
          onClick: speak,
        }, h('span', { dangerouslySetInnerHTML: { __html: ICON_SPEAK } }), h('span', null, t.speak))
      : null,
    h('button', {
      type: 'button',
      className: 'sa-btn',
      disabled: state.answer === '',
      onClick: () => props.onCopy(state.answer),
    }, h('span', { dangerouslySetInnerHTML: { __html: ICON_COPY } }), h('span', null, t.copy)),
    h('button', {
      type: 'button',
      className: 'sa-btn',
      disabled: !canQuote || state.source === '',
      title: canQuote ? t.quote : t.notWritable,
      onClick: props.onQuote,
    }, h('span', { dangerouslySetInnerHTML: { __html: ICON_QUOTE } }), h('span', null, t.quote)),
    h('div', { className: 'sa-spacer' }),
    h('button', {
      type: 'button',
      className: 'sa-btn',
      'data-accent': 'true',
      onClick: () => dispatch({ type: 'mode', mode: 'ask' }),
    }, h('span', { dangerouslySetInnerHTML: { __html: ICON_ASK } }), h('span', null, t.modes.ask)),
  ),
  state.mode === 'ask'
    ? h('div', { className: 'sa-ask' },
      h('textarea', {
        ref: input,
        rows: 1,
        maxLength: 500,
        placeholder: t.placeholder,
        value: state.question,
        onChange: (event: Event) => dispatch({
          type: 'question',
          text: (event.currentTarget as HTMLTextAreaElement).value,
        }),
        onKeyDown: (event: KeyboardEvent) => {
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault()
            props.onSend()
          }
        },
      }),
      h('button', {
        type: 'button',
        className: 'sa-send',
        'aria-label': t.send,
        title: t.send,
        disabled: busy,
        onClick: props.onSend,
      }, h('span', { dangerouslySetInnerHTML: { __html: ICON_SEND } })),
    )
    : null)
}

/**
 * The scrolling body: skeleton, answer, or a state message.
 * @param props - the panel props.
 * @param busy - true while tokens may still arrive.
 * @param hasAnswer - true when there is already text to read.
 * @param thinking - true while the model is reasoning before its first answer token.
 * @returns the body's children.
 */
function bodyOf(props: PanelProps, busy: boolean, hasAnswer: boolean, thinking: boolean): ReactElement[] {
  const { state, t, dispatch } = props

  if (state.phase === 'empty') {
    return [h('div', { key: 'empty', className: 'sa-empty' },
      h('h4', null, t.emptyTitle),
      h('p', null, t.emptyBody),
      h('div', { className: 'sa-empty-acts' },
        h('button', {
          type: 'button',
          className: 'sa-btn',
          onClick: () => props.onCopy(state.source),
        }, h('span', { dangerouslySetInnerHTML: { __html: ICON_COPY } }), h('span', null, t.emptyCopy)),
        h('button', {
          type: 'button',
          className: 'sa-btn',
          'data-accent': 'true',
          onClick: () => dispatch({ type: 'mode', mode: 'ask' }),
        }, h('span', { dangerouslySetInnerHTML: { __html: ICON_ASK } }), h('span', null, t.modes.ask)),
      ))]
  }

  // A very long selection asks once before it is sent (SPEC §12.7). The count is
  // the point of the question: the reader can see the size they are about to pay
  // for, in the same unit the source line already uses.
  if (state.phase === 'confirm') {
    const size = countLabel(state.source, { word: t.unitWord, char: t.unitChar, wordOne: t.unitWordOne, charOne: t.unitCharOne })
    return [
      h('div', { key: 'confirm', className: 'sa-confirm' },
        h('p', { className: 'sa-confirm-title' }, t.confirm.title),
        h('p', { className: 'sa-confirm-body' }, `${state.source.length} ${t.unitChar} · ${size} · ${t.confirm.body}`),
        h('div', { className: 'sa-confirm-acts' },
          h('button', {
            type: 'button',
            className: 'sa-retry',
            onClick: () => props.onConfirmSend(state.mode),
          }, t.confirm.send),
          h('button', {
            type: 'button',
            className: 'sa-btn',
            onClick: () => dispatch({ type: 'close' }),
          }, t.confirm.cancel))),
    ]
  }

  if (state.phase === 'failed') {
    // Three distinct parts, never the same sentence twice: what happened (the
    // heading), the Host's own reason, and what the reader can do.
    //
    // The reason is printed verbatim. A generic heading on its own ("the model was
    // unreachable") is true of every failure — a missing credential, an
    // unsupported reasoning effort, a rejected control — and so tells the reader
    // nothing they can act on. `failureOf` keeps the Host's one-line reason for
    // exactly this, so whatever it says is shown under a small label.
    const lines = state.failure
      .split('\n')
      .map(line => line.trim())
      .filter(line => line !== '' && line !== t.failedTitle)
    return [
      h('div', { key: 'err', className: 'sa-error', role: 'alert' },
        h('span', { dangerouslySetInnerHTML: { __html: ICON_ALERT } }),
        h('div', { className: 'sa-error-body' },
          h('p', null, t.failedTitle),
          lines.length === 0
            ? null
            : h('p', { className: 'sa-error-reason' },
              h('span', { className: 'sa-error-label' }, `${t.failedDetail}：`),
              lines.join(' ')),
          h('p', { className: 'sa-error-keep' }, t.failedKeep))),
      h('div', { key: 'retry', style: { marginTop: '10px', display: 'flex', gap: '6px' } },
        h('button', { type: 'button', className: 'sa-retry', onClick: props.onRetry }, t.retry)),
    ]
  }

  const blocks: ReactElement[] = []

  // The skeleton is the "no token yet" wait (SPEC §6): three bars the size of the
  // content they stand in for. Once any token arrives the phase turns `ready` and
  // the indicator below takes over, so the two never show at the same time.
  if (state.phase === 'loading' && !hasAnswer && !thinking) {
    blocks.push(h('div', { key: 'skel', className: 'sa-skeleton' }, h('i'), h('i'), h('i')))
  }

  // Translate and explain have no thread to hang the indicator on, so the wait
  // gets its own line. The ask tab renders it inside the answer area instead, so
  // the reader sees it directly under the question they just sent.
  if (thinking && state.mode !== 'ask') {
    blocks.push(h(Streaming, { key: 'thinking', label: t.streaming }))
  }

  // The follow-up tab's empty thread: a hint and the questions about this
  // selection, never a canned answer (SPEC §4.1).
  if (state.mode === 'ask' && state.history.length === 0 && !hasAnswer && !busy && !thinking) {
    blocks.push(...emptyAskBlocks(props))
  }

  if (hasAnswer) {
    if (state.mode === 'translate') {
      blocks.push(...translateBlocks(state.answer, busy, t, props.targetLanguage))
    } else if (state.mode === 'explain') {
      blocks.push(...explainBlocks(state.answer, t, busy))
    } else {
      // A finished turn lives in history and `answer` is cleared; a live one is
      // still in `answer`. Both are drawn here so the thread survives a send and
      // tokens appear where the reader is looking.
      //
      // The in-flight turn (`pending`) is drawn from the moment send is pressed,
      // so the reader's own words are on screen before the first token — the
      // question used to sit in the textarea until the answer finished.
      blocks.push(h('div', { key: 'answer', className: 'sa-thread' },
        ...state.history.flatMap((turn, index) => [
          h('div', { key: `q${index}`, className: 'sa-q' }, turn.question),
          h('p', { key: `a${index}`, className: 'sa-a' }, turn.answer),
        ]),
        state.pending === ''
          ? null
          : h('div', { key: 'q-live', className: 'sa-q' }, state.pending),
        // The answer area appears with the question, not with the first token:
        // an empty column under the reader's bubble is what makes the wait read
        // as "the agent is working" instead of "nothing happened".
        state.pending !== '' || state.answer !== '' || busy
          ? h('p', { key: 'a', className: 'sa-a' },
            state.answer === '' ? null : tidyAnswer(state.answer),
            busy && state.answer !== '' ? h('span', { className: 'sa-caret' }) : null,
            busy && state.answer === '' ? h(Streaming, { label: t.streaming }) : null)
          : null))
    }
  }

  if (state.notice !== '') {
    blocks.push(h('p', { key: 'notice', className: 'sa-note' }, state.notice))
  }

  return blocks
}

/**
 * The live "still working" indicator.
 *
 * It replaces the old thinking block (D-013): the model's reasoning is not shown,
 * only the fact that it is running. Three dots that pulse in sequence say
 * "working" without asking the reader to read anything, and the label keeps it
 * meaningful to a screen reader and to anyone who has motion reduced — where the
 * dots stop animating but the word stays.
 *
 * @param props - the label to announce.
 * @returns the indicator element.
 */
function Streaming(props: { readonly label: string }): ReactElement {
  return h('span', { className: 'sa-live', role: 'status', 'aria-live': 'polite' },
    h('span', { className: 'sa-live-dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
    h('span', { className: 'sa-live-label' }, props.label))
}

/**
 * The translation tab's four layers.
 *
 * Route label → translation → metadata → context note (SPEC §4.0). The label and
 * metadata are derived here rather than asked of the model: this build has no
 * offline glossary, so the route is always the model's, and padding a candidate
 * count nobody counted is exactly the dishonesty the spec warns about.
 *
 * @param answer - the raw answer, translation plus note.
 * @param busy - whether the caret belongs at the end.
 * @param t - copy, for the route label and the metadata units.
 * @param targetLanguage - the language the answer was requested in.
 * @returns the rendered blocks.
 */
function translateBlocks(
  answer: string,
  busy: boolean,
  t: Copy,
  targetLanguage: string,
): ReactElement[] {
  const parts = splitTranslation(answer)
  // Cleanup runs on display, not on the stored answer: the reader may switch tabs
  // and come back, and each render must produce the same text from the same raw
  // stream. Clause separators become line breaks, which is what makes a
  // `协调；对齐` definition scannable at a glance.
  const text = tidyAnswer(parts.text, { lines: true })
  const note = tidyAnswer(parts.note)
  const cjk = /[\u3400-\u4dbf\u4e00-\u9fff]/u.test(text)
  const meta = translationMeta(text, t, targetLanguage)
  const blocks: ReactElement[] = [
    h('div', { key: 'route', className: 'sa-trans-head' },
      h('span', null, t.routeAi)),
    h('p', {
      key: 'answer',
      className: 'sa-trans',
      'data-cjk': cjk ? 'true' : 'false',
    }, text, busy && !parts.separated ? h('span', { className: 'sa-caret' }) : null),
  ]
  if (meta !== '') blocks.push(h('p', { key: 'meta', className: 'sa-trans-meta' }, meta))
  if (note !== '') blocks.push(h('p', { key: 'note', className: 'sa-trans-note' }, note))
  return blocks
}

/**
 * Metadata line under a translation: shape, language, and size.
 *
 * The language is the one the answer was *requested in*, not one sampled from the
 * answer text. Sampling looked reasonable and was wrong in the most visible way:
 * `协调（reconciliation）` contains Latin letters inside the gloss, so a Chinese
 * translation was labelled "English" (caught in a screenshot).
 *
 * @param text - the translated text.
 * @param t - copy, for the shape label and the counting unit.
 * @param targetLanguage - the language this answer was asked to be in.
 * @returns a short line, or an empty string when nothing is worth stating.
 */
function translationMeta(text: string, t: Copy, targetLanguage: string): string {
  const trimmed = text.trim()
  if (trimmed === '') return ''
  const shape = /\s/u.test(trimmed) || trimmed.length > 20 ? t.shapeSentence : t.shapeTerm
  // One implementation of the count, not two. This used to repeat the same
  // branch inline, which meant the singular form was fixed in one place and
  // missed here — the panel said "1 words" in the metadata line while the chip
  // above it said the right thing.
  const size = countLabel(trimmed, {
    word: t.unitWord,
    char: t.unitChar,
    wordOne: t.unitWordOne,
    charOne: t.unitCharOne,
  })
  // Filter on truthiness, not on `!== ''`: a missing target language arrives as
  // `undefined`, which survived the old test and left a visible empty slot in the
  // line (`术语 ·  · 2 字`).
  return [shape, targetLanguage, size].filter(part => typeof part === 'string' && part !== '').join(' · ')
}

/**
 * The empty follow-up thread: one hint line and the questions the selection
 * suggests.
 * @param props - the panel props, for the click handler and the copy.
 * @returns the rendered blocks.
 */
function emptyAskBlocks(props: PanelProps): ReactElement[] {
  const { t, onSuggest, state } = props

  // The model's questions are the ones worth offering: they are grounded in this
  // passage. The static table stays as the fallback while the model is thinking
  // and when its answer is unusable, so the thread is never a bare box.
  const fromModel = state.suggestions ?? []
  const kind = suggestKind(state.source, t.language)
  const fallback = kind === null ? [] : [...t.suggest[kind]]
  const questions = fromModel.length > 0 ? fromModel : fallback

  return [
    h('div', { key: 'ask-empty', className: 'sa-ask-empty' },
      h('p', { className: 'sa-ask-hint' }, t.askHint),
      state.suggesting && fromModel.length === 0
        ? h('div', { key: 'chip-skel', className: 'sa-chip-skeleton' },
          h('i'), h('i'), h('i'))
        : questions.length === 0
          ? null
          : h('div', { className: 'sa-chips' },
            ...questions.map(question => h('button', {
              key: question,
              type: 'button',
              className: 'sa-suggest',
              onClick: () => onSuggest(question),
            }, question)))),
  ]
}

/**
 * Render an explanation as a lead plus bullets.
 *
 * The model is asked for "- " bullets; when it answers in prose anyway, the
 * whole answer is shown as the lead rather than dropped on the floor.
 *
 * @param answer - the raw answer.
 * @param t - copy.
 * @param busy - whether the caret belongs at the end.
 * @returns the rendered blocks.
 */
function explainBlocks(answer: string, t: Copy, busy: boolean): ReactElement[] {
  const lines = tidyAnswer(answer)
    .split('\n').map(line => line.trim()).filter(line => line !== '')
  const bullets: string[] = []
  const lead: string[] = []
  for (const line of lines) {
    if (/^[-*•]\s+/u.test(line)) bullets.push(line.replace(/^[-*•]\s+/u, ''))
    else if (bullets.length === 0) lead.push(line)
    else bullets[bullets.length - 1] = `${bullets[bullets.length - 1] ?? ''} ${line}`
  }
  const caret = busy ? h('span', { className: 'sa-caret' }) : null
  if (bullets.length === 0) {
    return [h('p', { key: 'lead', className: 'sa-answer' }, answer, caret)]
  }
  return [
    h('p', { key: 'lead', className: 'sa-lead' }, lead.length > 0 ? lead.join(' ') : t.explainLead, caret),
    h('ul', { key: 'list', className: 'sa-list' },
      ...bullets.map((text, index) => h('li', { key: index }, h('span', null, text)))),
  ]
}

/**
 * The inline style the placement produces.
 * @param state - current panel state.
 * @returns the style object.
 */
function styleOf(state: PanelState): Record<string, string | number> {
  const anchor = state.anchor
  const dragged = state.dragged
  const left = dragged?.left ?? anchor?.left ?? 16
  const top = dragged?.top ?? anchor?.top ?? 80
  return {
    left: `${left}px`,
    top: `${top}px`,
    maxHeight: anchor === null ? '540px' : `${anchor.maxHeight}px`,
    '--sa-origin': anchor?.origin ?? '50% 0%',
  } as Record<string, string | number>
}

/**
 * Keep Tab inside the panel.
 *
 * `role="dialog"` alone does not trap focus; without this, Tab walks out into
 * the transcript behind a panel the reader is still using.
 *
 * @param event - the keydown event.
 * @param root - the panel element.
 */
function trap(event: KeyboardEvent, root: HTMLDivElement | null): void {
  if (root === null) return
  const focusable = [...root.querySelectorAll<HTMLElement>(
    'button:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
  )].filter(element => element.offsetParent !== null || element === document.activeElement)
  if (focusable.length === 0) return
  const first = focusable[0]
  const last = focusable[focusable.length - 1]
  const active = document.activeElement
  if (event.shiftKey && (active === first || active === root)) {
    event.preventDefault()
    last?.focus()
  } else if (!event.shiftKey && active === last) {
    event.preventDefault()
    first?.focus()
  }
}
