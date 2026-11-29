/**
 * Suggested questions for the empty follow-up thread.
 *
 * The panel's ask tab has no content of its own until the reader types, and the
 * spec is explicit that nothing in that body may look like an answer. What it may
 * show is a short hint plus a few questions.
 *
 * Two sources, in order of preference. The model writes questions grounded in
 * this passage (`parseSuggestions` below); the static table in `dictionaries.ts`
 * covers the two moments when there are none yet — while the request is in flight
 * and when it fails — so the thread is never an empty box. `suggestKind` decides
 * which static group fits, which is also what makes the fallback feel specific
 * rather than generic.
 *
 * @module @lemonsleet/dsh-selection-assistant/client/suggest
 */

/** The kinds of selection the panel offers questions for. */
export type SuggestKind = 'term' | 'sentence' | 'code' | 'foreign'

/** Markers that only appear in code, a stack trace, or a compiler error. */
const CODE_MARKERS = /[{}();]|=>|\b\w*Error\b|\bat\s+\w+\.|\bthrow\b|\bundefined\b|\bnull\b|\w+Exception\b/u

/**
 * Character counts that separate "one term" from "a passage".
 *
 * The spec states the rule as "no spaces, length ≤ 20", which is written for
 * space-delimited text. CJK prose has no spaces at all, so applying it literally
 * would file a ten-character Chinese clause under "term" and offer it glossary
 * questions. CJK is far denser per character, hence the much lower threshold:
 * eight characters is already a clause.
 */
const MAX_TERM_LATIN = 20
const MAX_TERM_CJK = 8

/** A Han character, used to tell "this is already Chinese" from a foreign phrase. */
const HAS_HAN = /[\u3400-\u4dbf\u4e00-\u9fff]/u

/**
 * Decide which group of questions fits a selection.
 *
 * Shape is tested before language, matching the spec's own order. A single
 * English word selected in a Chinese interface is a *term* first: the reader
 * wants to know what it does, and "translate this accurately" is a worse offer
 * for one word than for a sentence. Language only decides between the sentence
 * and foreign groups, where it genuinely changes what the reader is asking for.
 *
 * Code is tested first of all, because a stack trace is also "text with spaces",
 * and a reader looking at one wants the debugging questions rather than a
 * summary of a passage.
 *
 * @param text - the selected text, already trimmed.
 * @param uiLanguage - the interface language name, for the foreign check.
 * @returns the group to offer, or null when nothing is known about the selection
 *   (an empty selection offers no questions rather than guessing).
 */
export function suggestKind(text: string, uiLanguage: string): SuggestKind | null {
  const trimmed = typeof text === 'string' ? text.trim() : ''
  if (trimmed === '') return null

  if (CODE_MARKERS.test(trimmed)) return 'code'

  // Shape, measured in the script's own terms: CJK counts characters because it
  // has no spaces to count, Latin counts words.
  const isHan = HAS_HAN.test(trimmed)
  const termLimit = isHan ? MAX_TERM_CJK : MAX_TERM_LATIN
  if (!/\s/u.test(trimmed) && trimmed.length <= termLimit) return 'term'

  // Past a single term, a language mismatch is the stronger signal: a Chinese
  // reader looking at an English clause needs it translated, not summarised.
  const uiIsChinese = /^zh/iu.test(uiLanguage) || uiLanguage === 'Chinese'
  if (isHan !== uiIsChinese) return 'foreign'
  return 'sentence'
}

/** The most questions the thread will offer. More than three stops being a choice. */
export const MAX_SUGGESTIONS = 3

/**
 * Read the model's question list.
 *
 * The prompt asks for `- ` bullets; models sometimes answer with numbered lines
 * or bare sentences. All three are accepted, because a usable question is worth
 * more than a strict format — but a line that is not a question is dropped, since
 * a "suggestion" that reads like a statement would be pasted into the composer as
 * a question the reader never asked.
 *
 * @param answer - the raw suggestion answer.
 * @returns at most {@link MAX_SUGGESTIONS} questions, possibly none.
 */
export function parseSuggestions(answer: string): string[] {
  if (typeof answer !== 'string' || answer.trim() === '') return []
  const lines = answer
    .split('\n')
    .map(line => line.trim())
    // Strip a bullet or a leading number, whichever the model used.
    .map(line => line.replace(/^(?:[-*•]|\d+[.)])\s*/u, '').trim())
    .filter(line => line !== '')

  const questions: string[] = []
  for (const line of lines) {
    // A question mark is the cheapest reliable signal that this is askable. It
    // covers both scripts, and the prompt asks for questions, so its absence
    // means the line is prose that slipped through.
    if (!/[?？]/u.test(line)) continue
    if (questions.includes(line)) continue
    questions.push(line)
    if (questions.length === MAX_SUGGESTIONS) break
  }
  return questions
}