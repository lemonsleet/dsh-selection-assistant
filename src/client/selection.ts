/**
 * Reading the reader's selection and placing the panel beside it.
 *
 * Every *decision* here is a plain function taking geometry as an argument, so
 * a test can call it with fake rectangles and no DOM. Only the three readers at
 * the bottom touch `window`, and each one returns a value rather than mutating
 * anything: this module must never change the page it measures, because the
 * selection it reads belongs to the reader, not to the plugin.
 *
 * @module @lemonsleet/dsh-selection-assistant/client/selection
 */
import {
  MAX_CONTEXT_CHARS,
  MAX_TEXT_CHARS,
  PANEL_GAP,
  PANEL_MARGIN,
  PANEL_MAX_HEIGHT,
  PANEL_MIN_HEIGHT,
  PANEL_WIDTH,
} from '../shared/protocol.ts'

/** A rectangle in viewport coordinates, the shape `getBoundingClientRect` returns. */
export interface Box {
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
  readonly width: number
  readonly height: number
}

/** The viewport the panel is placed inside. */
export interface Viewport {
  readonly width: number
  readonly height: number
}

/** Where the panel goes and how it may be clipped. */
export interface Placement {
  readonly left: number
  readonly top: number
  readonly maxHeight: number
  /** `transform-origin`, so the open animation grows from the anchor's side. */
  readonly origin: string
  /** True when the panel sits above the selection. */
  readonly flipped: boolean
  /** True when the panel had to be shrunk to fit at all. */
  readonly clipped: boolean
}

/** A usable selection: its text, where it is, and the prose around it. */
export interface Selection {
  readonly text: string
  /** Trimmed to {@link MAX_TEXT_CHARS}. */
  readonly bounded: string
  /** Rectangles the selection covers, empty ones already dropped. */
  readonly rects: readonly Box[]
  /** Union of {@link rects}: the box the panel is anchored to. */
  readonly bounds: Box
  /** Surrounding prose, trimmed to the caller's budget. */
  readonly context: string
  /** The element the reader selected inside. */
  readonly source: HTMLElement
  /**
   * A detached copy of the selection's range.
   *
   * This is what keeps the panel attached to its passage. `window.getSelection()`
   * collapses the moment the reader clicks anywhere else — including inside the
   * panel itself — so a live selection cannot be re-measured once the answer is
   * being read. The clone still resolves to the same text nodes, so
   * `getBoundingClientRect()` keeps returning the passage's current position even
   * though nothing is visually selected any more.
   */
  readonly range: Range | null
}

/** The composer, this panel, and anything else a selection must not come from. */
const EXCLUDED = [
  '[data-composer-seat]',
  '[data-text-interaction-exclude]',
  'input',
  'textarea',
  'select',
  '[contenteditable="true"]',
  '.sa-panel',
  '.sa-mark',
].join(', ')

/**
 * Convert a `DOMRect` into the plain box this module reasons about.
 * @param rect - any rectangle.
 * @returns the same rectangle as a plain object.
 */
export function toBox(rect: DOMRect): Box {
  return {
    left: rect.left,
    top: rect.top,
    right: rect.left + rect.width,
    bottom: rect.top + rect.height,
    width: rect.width,
    height: rect.height,
  }
}

/**
 * Union of several rectangles; the anchor the panel is placed against.
 * @param boxes - rectangles, assumed non-empty.
 * @returns their bounding box, or null when the list is empty.
 */
export function unionOf(boxes: readonly Box[]): Box | null {
  if (boxes.length === 0) return null
  let left = Infinity
  let top = Infinity
  let right = -Infinity
  let bottom = -Infinity
  for (const box of boxes) {
    if (box.left < left) left = box.left
    if (box.top < top) top = box.top
    if (box.right > right) right = box.right
    if (box.bottom > bottom) bottom = box.bottom
  }
  if (!Number.isFinite(left)) return null
  return { left, top, right, bottom, width: right - left, height: bottom - top }
}

/**
 * Decide where the panel goes.
 *
 * The rules, in order:
 *  1. Below the selection, 8px down, aligned to its **left** edge. Centring
 *     would push a long selection's panel off-screen, and the reader loses the
 *     line they were reading.
 *  2. Flip above when there is not enough room below **and** above is roomier.
 *  3. Push horizontally, then pull, keeping 12px from each edge.
 *  4. When neither side fits, take the roomier side and shrink the panel to the
 *     space that is left, never below {@link PANEL_MIN_HEIGHT}.
 *
 * @param anchor - the selection's bounding box, in viewport coordinates.
 * @param size - the panel's measured size.
 * @param viewport - the window's inner size.
 * @param gap - space between the selection and the panel.
 * @param margin - keep-out band from the viewport edge.
 * @returns the position, the height cap, and the animation origin.
 */
export function place(
  anchor: Box,
  size: { readonly width: number; readonly height: number },
  viewport: Viewport,
  gap: number = PANEL_GAP,
  margin: number = PANEL_MARGIN,
): Placement {
  const below = viewport.height - anchor.bottom - gap
  const above = anchor.top - gap
  const flip = below < size.height && below < above
  const originY = flip ? 100 : 0

  // Cap the height first, then derive the offset from the capped height: a
  // flipped panel whose top was computed from an uncapped height would hang off
  // the bottom of the viewport by exactly the amount it was shrunk.
  const room = Math.max(0, flip ? above - margin : viewport.height - anchor.bottom - gap - margin)
  const maxHeight = Math.round(
    Math.min(size.height, PANEL_MAX_HEIGHT, Math.max(PANEL_MIN_HEIGHT, room)),
  )
  const rawTop = flip ? anchor.top - gap - maxHeight : anchor.bottom + gap
  const top = clamp(rawTop, margin, Math.max(margin, viewport.height - margin - maxHeight))

  let left = anchor.left
  const widest = viewport.width - margin * 2
  if (left + size.width > viewport.width - margin) left = viewport.width - margin - size.width
  if (left < margin) left = margin
  // A viewport narrower than the panel wins over the left alignment: the panel
  // is allowed to reach both margins rather than hang off one edge.
  if (size.width > widest) left = margin

  return {
    left: Math.round(left),
    top: Math.round(top),
    maxHeight,
    origin: `50% ${originY}%`,
    flipped: flip,
    clipped: size.height > maxHeight,
  }
}

/** Keep a number inside a range. */
function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

/** Where the action bubble sits, in viewport coordinates. */
export interface BubblePlacement {
  readonly left: number
  readonly top: number
}

/**
 * Place the action bubble against a selection.
 *
 * The strip sits **below the selection, left-aligned to it** — the same edge the
 * panel below it uses, so the two surfaces read as one column hanging off the
 * passage. It is anchored to the selection's bounding box rather than to its last
 * line: "below and left" is a statement about the whole highlight, and anchoring
 * to the last line would slide the strip sideways on a multi-line selection,
 * which is exactly the drift this placement exists to avoid.
 *
 * This is a pure function of the current rectangles so the follow loop can call it
 * on every scroll: the buttons then keep the same offset from the text they belong
 * to, which is the only way their position reads as "attached" rather than
 * "dropped somewhere near".
 *
 * @param rects - the selection's current rectangles, in viewport coordinates.
 * @param size - the bubble's measured size.
 * @param viewport - the window's inner size.
 * @param gap - space between the selection and the bubble.
 * @param margin - keep-out band from the viewport edge.
 * @returns the position to render at.
 */
export function placeBubble(
  rects: readonly Box[],
  size: { readonly width: number; readonly height: number },
  viewport: Viewport,
  gap: number = 6,
  margin: number = 8,
): BubblePlacement {
  const bounds = unionOf(rects)
  if (bounds === null) return { left: margin, top: margin }

  // Left-aligned with the passage. Right-aligning was wrong twice over: it put the
  // strip at the *end* of the text rather than under its start, and it disagreed
  // with the panel, which has always been left-aligned.
  const left = clamp(bounds.left, margin, Math.max(margin, viewport.width - margin - size.width))

  // Below the passage, with the same 8px the panel uses. A selection near the
  // bottom of the window flips above instead of clamping to the edge, where the
  // strip would cover the words it is meant to annotate.
  const below = bounds.bottom + gap
  const above = bounds.top - gap - size.height
  const fitsBelow = below + size.height <= viewport.height - margin
  const top = fitsBelow ? below : Math.max(margin, above)

  return { left: Math.round(left), top: Math.round(top) }
}

/**
 * Build the geometry half of a {@link Selection}.
 *
 * @param text - the selected text, already trimmed.
 * @param rects - the range's client rectangles.
 * @param context - surrounding prose.
 * @param source - the element the selection sits in.
 * @returns the measured selection without its range, or null when no rectangle
 *   is visible.
 */
export function describeSelection(
  text: string,
  rects: readonly Box[],
  context: string,
  source: HTMLElement,
): Omit<Selection, 'range'> | null {
  if (text === '') return null
  const visible = rects.filter(box => box.width > 0 && box.height > 0)
  const bounds = unionOf(visible)
  if (bounds === null) return null
  return {
    text,
    bounded: text.length > MAX_TEXT_CHARS ? text.slice(0, MAX_TEXT_CHARS) : text,
    rects: visible,
    bounds,
    context: context.length > MAX_CONTEXT_CHARS ? context.slice(0, MAX_CONTEXT_CHARS) : context,
    source,
  }
}

/**
 * Read the live selection.
 *
 * Rejects anything inside the composer, this plugin's own panel, or any element
 * the host marks as non-interactive text: selecting your own draft is copying,
 * not a request to analyse it.
 *
 * @param document - the page to read.
 * @param contextBudget - characters of surrounding prose to collect.
 * @returns the selection, or null when there is nothing usable.
 */
export function readSelection(document: Document, contextBudget = MAX_CONTEXT_CHARS): Selection | null {
  let selection: globalThis.Selection | null
  try {
    selection = document.getSelection()
  } catch {
    return null
  }
  if (selection === null || selection === undefined || selection.rangeCount === 0) return null
  if (selection.isCollapsed) return null

  const text = String(selection).replace(/\s+/gu, ' ').trim()
  if (text === '') return null

  const range = selection.getRangeAt(0)
  const node = range.startContainer
  const element = node instanceof Element ? node : node.parentElement
  if (element === null) return null
  if (element.closest(EXCLUDED) !== null) return null

  let rects: Box[] = []
  try {
    rects = [...range.getClientRects()].map(toBox)
  } catch {
    return null
  }

  const source = element.closest<HTMLElement>('[data-text-interaction-source]')
    ?? (range.commonAncestorContainer instanceof Element
      ? range.commonAncestorContainer as HTMLElement
      : range.commonAncestorContainer.parentElement)
  if (source === null) return null

  const context = surroundingText(range, source, contextBudget)
  const described = describeSelection(text, rects, context, source)
  if (described === null) return null
  // The clone is what lets the panel stay attached after the browser drops the
  // visible selection; a live range would go hollow the moment the reader clicks
  // inside the panel to read the answer.
  return { ...described, range: cloneRange(range) }
}

/**
 * Detach a copy of a range so it survives the selection being cleared.
 * @param range - the live selection range.
 * @returns the clone, or null when the browser refuses to copy it.
 */
export function cloneRange(range: Range): Range | null {
  try {
    return range.cloneRange()
  } catch {
    return null
  }
}

/**
 * The rectangles a stored range occupies right now.
 *
 * A stored range is not affected by the visible selection, so this is what the
 * follow loop measures: a scroll or a reflow moves the passage, and the `.`
 * rectangles move with it.
 *
 * @param range - a range previously cloned from a selection.
 * @returns its current rectangles, empties dropped; an empty list when the
 *   nodes have since left the document.
 */
export function rectsOfRange(range: Range | null): Box[] {
  if (range === null) return []
  try {
    // A range whose nodes were removed from the document no longer reports
    // client rectangles, which is exactly the "the passage is gone" signal.
    return [...range.getClientRects()].map(toBox).filter(box => box.width > 0 && box.height > 0)
  } catch {
    return []
  }
}

/**
 * The prose around a selection, taken from the block it sits in.
 *
 * The window is cut on both sides of the selection so a term at the end of a
 * long paragraph still carries the sentence that introduced it.
 *
 * @param range - the live selection range.
 * @param source - the text block the selection sits in.
 * @param budget - characters to return at most.
 * @returns trimmed surroundings, without the selection itself.
 */
export function surroundingText(range: Range, source: Element, budget: number): string {
  if (budget <= 0) return ''
  const block = (source.textContent ?? '').replace(/\s+/gu, ' ').trim()
  if (block === '') return ''
  // Offsets are taken against the block's own text, which is why the selected
  // text is matched inside it rather than trusted from the DOM position: the
  // selection may span elements the block's `textContent` concatenates.
  const selected = String(range).replace(/\s+/gu, ' ').trim()
  const at = selected === '' ? -1 : block.indexOf(selected)
  if (at < 0) return block.slice(0, budget)
  const half = Math.floor(budget / 2)
  const before = block.slice(Math.max(0, at - half), at)
  const after = block.slice(at + selected.length, at + selected.length + half)
  return `${before} ${after}`.replace(/\s+/gu, ' ').trim().slice(0, budget)
}

/**
 * The panel's size for placement: its measured height, capped by the spec.
 * @param element - the mounted panel.
 * @returns the size to plan with.
 */
export function panelSize(element: HTMLElement): { width: number; height: number } {
  return {
    width: element.offsetWidth || PANEL_WIDTH,
    height: Math.min(element.scrollHeight || element.offsetHeight, PANEL_MAX_HEIGHT),
  }
}

/**
 * The viewport of the window a document belongs to.
 * @param document - the page.
 * @returns its inner size, with a sane fallback for a detached document.
 */
export function viewportOf(document: Document): Viewport {
  const view = document.defaultView
  if (view === null) return { width: 1024, height: 768 }
  return { width: view.innerWidth, height: view.innerHeight }
}
