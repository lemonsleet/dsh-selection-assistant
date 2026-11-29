/**
 * The selection bubble.
 *
 * This is what a selection produces — not the panel (SPEC §3, §12.3). It is a
 * strip of actions beside the selected text, and it exists to move the decision
 * into one click:
 *
 *  - **whether** to spend anything (a selection on its own costs nothing), and
 *  - **which** mode to spend it on (the click names the mode, so the panel never
 *    lands on a guess and there is no wasted first request).
 *
 * The order is fixed: quote, translate, explain, follow-up. It used to lead with a
 * recommended mode and a small reason chip, and that was wrong twice over — the
 * buttons moved between selections, so muscle memory never formed, and the chip
 * explained a ranking nobody had asked about. A selection tool is used dozens of
 * times an hour; the strip must be in the same place every time.
 *
 * Quote leads because it is the one action that does not call a model: the
 * zero-cost path should be the easiest thing to hit, and the reader who only
 * wanted to quote never has to read past the first button.
 *
 * @module @lemonsleet/dsh-selection-assistant/client/bubble
 */
import { createElement as h } from 'react'
import type { ReactElement } from 'react'
import type { Copy } from './dictionaries.ts'
import { ICON_ASK, ICON_EXPLAIN, ICON_QUOTE, ICON_TRANSLATE } from './icons.ts'
import type { Mode } from './machine.ts'

/** What the bubble needs from its owner. */
export interface BubbleProps {
  readonly t: Copy
  /** Where the bubble goes, in viewport coordinates. */
  readonly left: number
  readonly top: number
  /** Pick an analysis mode: the one click that both decides and spends. */
  readonly onPick: (mode: Mode) => void
  /**
   * Quote the selection into the composer. Offered only when the conversation can
   * actually accept inserted text; a dead button is worse than a missing one.
   */
  readonly canQuote: boolean
  readonly onQuote: () => void
  /**
   * Receives the strip's element so its owner can measure it.
   *
   * The position is planned from the bubble's real size, not a guess, because a
   * guessed width would put the strip a few pixels off the passage on the first
   * selection and then snap into place — a jump that reads as a glitch.
   */
  readonly innerRef?: (element: HTMLDivElement | null) => void
  /**
   * Draw the strip invisibly for the one frame before its size is known.
   *
   * The position is planned from the measured width, so the first render has to
   * exist but must not be seen: showing it at a guess and then snapping it into
   * place is the one thing that would make the strip look detached from the text.
   * `visibility` rather than `opacity`, so an invisible strip cannot swallow a
   * click meant for the passage underneath it.
   */
  readonly hidden?: boolean
}

/**
 * Render the bubble.
 * @param props - copy, position, and the two handlers.
 * @returns the action strip.
 */
export function Bubble(props: BubbleProps): ReactElement {
  const { t, onPick, onQuote, canQuote } = props

  return h('div', {
    className: 'sa-bubble',
    role: 'group',
    'aria-label': t.bubbleLabel,
    ref: props.innerRef,
    style: {
      left: `${Math.round(props.left)}px`,
      top: `${Math.round(props.top)}px`,
      visibility: props.hidden === true ? 'hidden' : 'visible',
    },
    // A press inside the strip is not "the reader clicked elsewhere", so the
    // outside-press dismiss must not see it at all.
    onPointerDown: (event: PointerEvent) => event.stopPropagation(),
  },
  h('button', {
    type: 'button',
    className: 'sa-bub-act',
    'aria-label': canQuote ? t.quote : t.notWritable,
    title: canQuote ? t.quote : t.notWritable,
    disabled: !canQuote,
    onClick: onQuote,
  },
  h('span', { dangerouslySetInnerHTML: { __html: ICON_QUOTE } }),
  h('span', null, t.quote)),

  h('button', {
    type: 'button',
    className: 'sa-bub-act',
    'aria-label': t.modes.translate,
    title: t.modes.translate,
    onClick: () => onPick('translate'),
  },
  h('span', { dangerouslySetInnerHTML: { __html: ICON_TRANSLATE } }),
  h('span', null, t.modes.translate)),

  h('button', {
    type: 'button',
    className: 'sa-bub-act',
    'aria-label': t.modes.explain,
    title: t.modes.explain,
    onClick: () => onPick('explain'),
  },
  h('span', { dangerouslySetInnerHTML: { __html: ICON_EXPLAIN } }),
  h('span', null, t.modes.explain)),

  h('button', {
    type: 'button',
    className: 'sa-bub-act',
    'aria-label': t.modes.ask,
    title: t.modes.ask,
    onClick: () => onPick('ask'),
  },
  h('span', { dangerouslySetInnerHTML: { __html: ICON_ASK } }),
  h('span', null, t.modes.ask)))
}
