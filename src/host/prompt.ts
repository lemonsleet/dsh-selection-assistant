/**
 * Prompt construction for the three modes.
 *
 * The shape of each answer is fixed here rather than left to the model, because
 * the panel renders it in a bounded box: a translation is one short paragraph,
 * an explanation is a lead plus three bullets, and a follow-up is prose. Asking
 * for the structure outright is cheaper and steadier than parsing prose later.
 *
 * @module @lemonsleet/dsh-selection-assistant/host/prompt
 */
import { NOTE_MARKER } from '../shared/protocol.ts'
import type { NormalizedRequest } from './request.ts'

/** Instruction shared by every mode: what the panel cannot show. */
const LAYOUT = [
  'The answer is drawn in a small floating panel beside the text, so it must stay compact.',
  'Never open with a restatement of the selection, never add a preamble, never use headings.',
  'Markdown is allowed only where a mode asks for it.',
].join(' ')

/**
 * Instruction against doubled punctuation.
 *
 * Models routinely end a translation with `；;` or `，,` — the target punctuation
 * plus the source's — and the panel then shows both. Naming the failure is
 * cheaper than stripping it afterwards, so both ends do their part: this asks the
 * model not to produce it, and `normalizePunctuation` cleans up when it does.
 */
const PUNCTUATION = [
  'Use one punctuation mark where one belongs: never double a semicolon, comma, period or colon, and never mix the fullwidth and halfwidth forms of the same mark.',
].join(' ')

/**
 * Build the system message for one request.
 * @param request - the normalized request.
 * @returns the system prompt.
 */
export function buildSystem(request: NormalizedRequest): string {
  switch (request.action) {
    case 'translate':
      return [
        `Translate the selected text into ${request.targetLanguage || 'English'}.`,
        request.sourceLanguage === '' ? '' : `The text is written in ${request.sourceLanguage}.`,
        'Output the translation only — no source text, no explanation, no quotation marks.',
        'Preserve the original line breaks and punctuation style.',
        PUNCTUATION,
        'If the selection is a single word, give the most likely meaning in this context, then at most one short gloss of another common sense.',
        `After the translation, on its own line, write exactly ${NOTE_MARKER} and then one short sentence that says how the term is used in the surrounding passage.`,
        `When there is nothing worth adding, still write ${NOTE_MARKER} and leave the line after it empty.`,
        LAYOUT,
      ].filter(Boolean).join('\n')
    case 'explain':
      return [
        'Explain the selected text to a capable developer who has just met this term in the surrounding passage.',
        // The answer language is named outright, not left as "the reader's own
        // language". That phrase was ambiguous and the model resolved it against
        // the *selection*: an English passage got an English explanation even
        // when the reader's interface was Chinese. The selection's language and
        // the reader's language are two different facts, and only the second one
        // decides how the panel talks back.
        `Write the whole answer in ${request.answerLanguage || 'the language of the surrounding interface'}.`,
        'The selected text may be in another language; do not switch to it. Quoted terms may stay in their original form.',
        'Structure the answer exactly as:',
        '1. One sentence saying what it is.',
        '2. Exactly three bullet lines, each starting with "- ", each one short sentence.',
        '   The three bullets cover, in order: what it does, why it matters here, and the one thing people get wrong about it.',
        'Use the surrounding passage to ground the explanation in what the reader is actually reading.',
        'Do not use headings, bold labels, or a closing summary.',
        PUNCTUATION,
        LAYOUT,
      ].join('\n')
    case 'suggest':
      return [
        'Offer three follow-up questions about the selected text.',
        `Write them in ${request.answerLanguage || 'the reader\'s language'}.`,
        'Each question is a single short line that a reader could click to ask.',
        'Output exactly three lines, each starting with "- ", and nothing else.',
        'Base them on what the selection actually is and where it appears; do not repeat the same question with different wording.',
        PUNCTUATION,
      ].join('\n')
    default: {
      const language = request.answerLanguage || 'the language of the question'
      return [
        'Answer a follow-up question about the selected text.',
        `Reply in ${language}, in plain prose.`,
        'Keep it under about 120 words unless the question genuinely needs more.',
        'The earlier question-and-answer turns are given for context; do not repeat them.',
        PUNCTUATION,
        LAYOUT,
      ].join('\n')
    }
  }
}

/**
 * Build the user message: the selection, its surroundings, and the question.
 * @param request - the normalized request.
 * @returns the user prompt.
 */
export function buildUser(request: NormalizedRequest): string {
  const parts: string[] = []
  if (request.context !== '') {
    parts.push('Surrounding passage (for context only — do not translate or explain it):')
    parts.push('"""')
    parts.push(request.context)
    parts.push('"""')
    parts.push('')
  }
  parts.push('Selected text:')
  parts.push('"""')
  parts.push(request.text)
  parts.push('"""')
  if (request.action === 'ask') {
    parts.push('')
    if (request.history.length > 0) {
      parts.push('Earlier exchange about this selection:')
      for (const turn of request.history) {
        parts.push(`Q: ${turn.question}`)
        parts.push(`A: ${turn.answer}`)
      }
      parts.push('')
    }
    parts.push(`Question: ${request.question}`)
  }
  return parts.join('\n')
}

/**
 * The surrounding prose to send with a selection.
 *
 * The browser reads the nearest text block and the offsets of the selection
 * inside it; the window on either side is cut here so the bound the Host
 * enforces is the same one that shapes the prompt.
 *
 * @param block - the whole text block the selection sits in.
 * @param start - selection start offset inside `block`.
 * @param end - selection end offset inside `block`.
 * @param budget - maximum characters to return.
 * @returns the trimmed surroundings, without the selection itself.
 */
export function sliceContext(block: string, start: number, end: number, budget: number): string {
  if (typeof block !== 'string' || block === '') return ''
  if (!Number.isFinite(start) || !Number.isFinite(end)) return ''
  const limit = Number.isFinite(budget) ? Math.max(0, Math.floor(budget)) : 0
  if (limit === 0) return ''
  const safeStart = Math.max(0, Math.min(Math.floor(start), block.length))
  const safeEnd = Math.max(safeStart, Math.min(Math.floor(end), block.length))
  // Half the budget on each side keeps the selection centred in its context,
  // which is what a reader means by "the surrounding passage".
  const half = Math.floor(limit / 2)
  const before = block.slice(Math.max(0, safeStart - half), safeStart)
  const after = block.slice(safeEnd, Math.min(block.length, safeEnd + half))
  const joined = `${before} ${after}`.replace(/\s+/gu, ' ').trim()
  return joined.length > limit ? joined.slice(0, limit) : joined
}
