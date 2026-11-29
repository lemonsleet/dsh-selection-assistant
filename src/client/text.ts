/**
 * Answer text cleanup.
 *
 * Two cosmetic problems show up on screen often enough to be worth owning here
 * rather than hoping a prompt prevents them:
 *
 *  - **Doubled punctuation.** Models end a translation with `；;` or `，,` — the
 *    target mark plus the source's. The prompt asks them not to; this removes it
 *    when they do anyway, because a stray halfwidth semicolon in a Chinese
 *    sentence is the kind of detail that makes the whole panel feel unfinished.
 *  - **Semicolons mid-line.** A definition like `协调；对齐` is easier to scan when
 *    each clause gets its own line, so a clause separator becomes a line break.
 *
 * Both are pure string transforms, so the rules are testable without a DOM.
 *
 * @module @lemonsleet/dsh-selection-assistant/client/text
 */

/** Fullwidth/halfwidth pairs of the marks this module touches. */
const PAIRS: ReadonlyArray<readonly [string, string]> = [
  ['；', ';'],
  ['，', ','],
  ['。', '.'],
  ['：', ':'],
  ['！', '!'],
  ['？', '?'],
]

/**
 * Collapse a duplicated punctuation run to a single mark.
 *
 * Only a run that involves at least one **fullwidth** mark is touched. That
 * restriction is the whole point: the artefact being removed is the target
 * language's mark plus the source's (`；;`), while a pure ASCII `;;` is a legal
 * empty statement in C, Java and JavaScript — and this panel is used on code.
 * Collapsing `for (;;)` into `for (；)` would break a snippet the reader copied.
 *
 * The survivor is fullwidth, because the panel mostly shows Chinese and a lone
 * halfwidth mark beside Han text reads as a typo.
 *
 * @param text - one line of answer text.
 * @returns the line with doubled marks collapsed.
 */
export function collapseDoubledPunctuation(text: string): string {
  let out = text
  for (const [wide, narrow] of PAIRS) {
    const escapedWide = wide.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
    const escapedNarrow = narrow.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
    // A run of two or more of these marks that contains the fullwidth one at
    // least once. The lookahead-free form is deliberate: `{2,}` then a test keeps
    // the regex readable while still allowing `；;；`.
    const run = new RegExp(`(?:${escapedWide}|${escapedNarrow}){2,}`, 'gu')
    out = out.replace(run, (match) => (match.includes(wide) ? wide : match))
  }
  return out
}

/**
 * Split a clause separator onto its own line.
 *
 * Only a semicolon that separates two clauses is rewritten: one followed by more
 * text. A trailing semicolon at the very end of the answer is left alone, because
 * turning it into a dangling empty line is worse than keeping it.
 *
 * @param text - the answer text.
 * @returns the text with clause separators moved to line breaks.
 */
export function separateClauses(text: string): string {
  return text
    // A separator with something after it on the same line becomes a newline.
    .replace(/\s*[;；]\s*(?=\S)/gu, '\n')
    // Collapse runs of blank lines the split may have produced.
    .replace(/\n{3,}/gu, '\n\n')
}

/**
 * The full cleanup applied to a finished answer before it is rendered.
 *
 * Applied per line rather than to the whole string so a code block's own
 * punctuation is not rewritten into something that no longer compiles.
 *
 * @param text - the raw answer.
 * @param options - `lines` turns clause separators into line breaks.
 * @returns the cleaned text.
 */
export function tidyAnswer(text: string, options: { readonly lines?: boolean } = {}): string {
  if (typeof text !== 'string' || text === '') return ''
  const collapsed = text.split('\n').map(collapseDoubledPunctuation).join('\n')
  return options.lines === true ? separateClauses(collapsed) : collapsed
}
