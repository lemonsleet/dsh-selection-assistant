/**
 * Panel icons, as inline SVG.
 *
 * Inline paths rather than an icon font or emoji: the panel inherits the host's
 * text colour, so a monochrome stroke in `currentColor` is the only thing that
 * stays correct in both themes. Each icon is a `viewBox="0 0 16 16"` path set.
 *
 * @module @lemonsleet/dsh-selection-assistant/client/icons
 */

/** Build one stroked icon element. */
function svg(path: string, width = 1.4): string {
  return `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="${width}" `
    + 'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + path
    + '</svg>'
}

/** Build one filled icon element. */
function solid(path: string): string {
  return '<svg viewBox="0 0 16 16" fill="currentColor" stroke="none" aria-hidden="true">'
    + path
    + '</svg>'
}

/** Translate: a name glyph plus a language swap. */
export const ICON_TRANSLATE = svg(
  '<path d="M2 4h6M5 2.5V4M6.6 4c0 2.6-1.8 4.6-4.1 5.6M3.4 6.3c.7 1.4 1.9 2.4 3.3 2.9"/>'
  + '<path d="M9.2 13.5 11.8 7l2.6 6.5M10.2 11.4h3.2"/>',
)

/** Explain: a spark, the "make sense of it" glyph. */
export const ICON_EXPLAIN = svg(
  '<path d="M8 1.8 9.6 6l4.2 1.6-4.2 1.6L8 13.4 6.4 9.2 2.2 7.6 6.4 6z"/>'
  + '<path d="M12.2 11.4l.6 1.3 1.3.6-1.3.6-.6 1.3-.6-1.3-1.3-.6 1.3-.6z"/>',
)

/** Ask: a speech bubble. */
export const ICON_ASK = svg(
  '<path d="M13.6 7.6c0 2.8-2.5 5-5.6 5-2 0-3.7-.9-4.7-2.3L2 11.4l.7-2.1a4.6 4.6 0 0 1-.5-1.9c0-2.8 2.5-5 5.6-5s5.8 2.4 5.8 5.2z"/>',
)

/** Close: a cross. */
export const ICON_CLOSE = svg('<path d="M4 4l8 8M12 4l-8 8"/>', 1.5)

/** Copy: two overlapping sheets. */
export const ICON_COPY = svg(
  '<rect x="5.5" y="5.5" width="8" height="8" rx="2"/>'
  + '<path d="M10.5 3.5v-.2a1.8 1.8 0 0 0-1.8-1.8H4.3a1.8 1.8 0 0 0-1.8 1.8v4.4c0 1 .8 1.8 1.8 1.8h.2"/>',
)

/** Pin: a pushpin, upright when pinned. */
export const ICON_PIN = svg(
  '<path d="M6 2.2h4l-.6 3.3 2.1 1.9v1H4.5v-1l2.1-1.9z"/><path d="M8 8.4v5.4"/>',
)

/** Speak: a speaker with waves. */
export const ICON_SPEAK = svg(
  '<path d="M7.5 2.8 4.4 5.4H2.4v5.2h2l3.1 2.6z"/>'
  + '<path d="M10.2 5.8a3 3 0 0 1 0 4.4M12.2 4a5.6 5.6 0 0 1 0 8"/>',
)

/** Send: an upward arrow. */
export const ICON_SEND = svg('<path d="M8 12.8V3.6M4.2 7.2 8 3.4l3.8 3.8"/>', 1.6)

/** Alert: a warning triangle. */
export const ICON_ALERT = svg(
  '<path d="M8 2.8 13.8 13H2.2z"/><path d="M8 6.6v2.9M8 11.3v.1"/>',
)

/**
 * Quote: two blockquote marks, filled.
 *
 * Filled rather than stroked. At the 13-14px the bubble and toolbar use, a 1.2px
 * stroke left the two curls reading as the digits `66` — caught in a screenshot
 * before this was changed. A filled glyph survives downscaling because its edge is
 * the shape itself, not a hairline that can land between device pixels.
 */
export const ICON_QUOTE = solid(
  '<path d="M6.6 3.4C4.3 4.7 3 6.6 3 8.8c0 1.6 1 2.8 2.5 2.8 1.2 0 2.1-.9 2.1-2.1 0-1.1-.8-1.9-1.9-1.9h-.3c.2-1 .9-1.9 2-2.5z"/>'
  + '<path d="M12.8 3.4C10.5 4.7 9.2 6.6 9.2 8.8c0 1.6 1 2.8 2.5 2.8 1.2 0 2.1-.9 2.1-2.1 0-1.1-.8-1.9-1.9-1.9h-.3c.2-1 .9-1.9 2-2.5z"/>',
)
