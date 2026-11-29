/**
 * The selection highlight.
 *
 * The panel covers the passage the reader selected, so they lose the anchor that
 * told them which words they were asking about. This layer draws the selection's
 * rectangles back on top of the page while the panel is open — a translucent wash
 * plus an underline, never a solid cover, so the text stays legible underneath.
 *
 * It is `pointer-events: none` and portalled to `document.body`: a highlight that
 * swallowed clicks would make the transcript unselectable, which is the opposite
 * of what a selection tool should do.
 *
 * @module @lemonsleet/dsh-selection-assistant/client/mark
 */
import { createElement as h } from 'react'
import type { ReactElement } from 'react'
import type { Box } from './selection.ts'

/** What the highlight layer needs. */
export interface MarkProps {
  /** The selection's rectangles, in viewport coordinates. */
  readonly rects: readonly Box[]
  /** Whether the highlight is a live selection or a frozen one. */
  readonly pinned: boolean
}

/**
 * Render one transparent block per selection rectangle.
 *
 * Multi-line selections produce several rectangles (one per line), and drawing
 * them individually is what makes the highlight follow the text instead of
 * covering the whole paragraph as one big box.
 *
 * @param props - the rectangles and the pin state.
 * @returns the highlight layer, or null when there is nothing to draw.
 */
export function Mark({ rects, pinned }: MarkProps): ReactElement | null {
  const visible = rects.filter(box => box.width > 0 && box.height > 0)
  if (visible.length === 0) return null
  return h('div', { className: 'sa-mark-layer', 'aria-hidden': 'true' },
    ...visible.map((box, index) => h('div', {
      key: index,
      className: 'sa-mark',
      'data-pinned': pinned ? 'true' : 'false',
      style: {
        left: `${Math.round(box.left)}px`,
        top: `${Math.round(box.top)}px`,
        width: `${Math.round(box.width)}px`,
        height: `${Math.round(box.height)}px`,
      },
    })))
}
