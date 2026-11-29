/**
 * Request validation for the analysis route.
 *
 * Validation happens before any model work so a malformed or oversized request
 * costs nothing. Every bound comes from the shared protocol module, so the
 * browser and the Host cannot disagree about what is acceptable.
 *
 * @module @lemonsleet/dsh-selection-assistant/host/request
 */
import {
  ACTIONS,
  MAX_CONTEXT_CHARS,
  MAX_HISTORY_TURNS,
  MAX_TEXT_CHARS,
  MAX_TURN_CHARS,
  type Action,
  type HistoryTurn,
} from '../shared/protocol.ts'

/** A validated, bounded request. */
export interface NormalizedRequest {
  /**
   * The work to do. `suggest` is accepted here rather than in {@link Action}: it
   * is the one request that is not a tab, and the panel uses it to fill the
   * follow-up tab's empty thread.
   */
  readonly action: Action | 'suggest'
  readonly text: string
  readonly context: string
  readonly question: string
  readonly history: readonly HistoryTurn[]
  readonly sourceLanguage: string
  readonly targetLanguage: string
  readonly answerLanguage: string
  /** Interface language id, for suggested questions in the reader's language. */
  readonly locale: string
}

/** Either the request or the reason it was refused. */
export type ParseResult =
  | { readonly request: NormalizedRequest; readonly error?: undefined }
  | { readonly error: string; readonly request?: undefined }

/**
 * Normalize one analysis request.
 *
 * @param body - the decoded JSON body.
 * @returns either the request or the refusal reason; shapes are normalized,
 *   bounds are enforced.
 */
export function parseRequest(body: unknown): ParseResult {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'body must be a JSON object' }
  }
  const raw = body as Record<string, unknown>
  const action = typeof raw.action === 'string' ? raw.action : ''
  if (!isAction(action)) {
    return { error: `action must be one of ${[...ACTIONS, 'suggest'].join(', ')}` }
  }
  const text = clamp(typeof raw.text === 'string' ? raw.text.trim() : '', MAX_TEXT_CHARS)
  if (text === '') return { error: 'text must not be empty' }

  const context = clamp(typeof raw.context === 'string' ? raw.context.trim() : '', MAX_CONTEXT_CHARS)
  const question = clamp(typeof raw.question === 'string' ? raw.question.trim() : '', MAX_TURN_CHARS)
  if (action === 'ask' && question === '') return { error: 'ask needs a question' }

  return {
    request: {
      action,
      text,
      context,
      question,
      history: history(raw.history),
      sourceLanguage: label(raw.sourceLanguage),
      targetLanguage: label(raw.targetLanguage),
      answerLanguage: label(raw.answerLanguage),
      locale: label(raw.locale),
    },
  }
}

/** True when the value names work this route can do. */
function isAction(value: string): value is Action | 'suggest' {
  return value === 'suggest' || (ACTIONS as readonly string[]).includes(value)
}

/**
 * Keep the last few follow-up turns, each bounded.
 *
 * Unusable entries are dropped *before* the tail is taken, so a malformed turn
 * at the end cannot silently shorten the history the reader actually built up.
 *
 * @param value - the raw history array.
 * @returns normalized turns; unusable entries are dropped rather than failing.
 */
function history(value: unknown): HistoryTurn[] {
  if (!Array.isArray(value)) return []
  const turns: HistoryTurn[] = []
  for (const item of value) {
    if (item === null || typeof item !== 'object') continue
    const turn = item as Record<string, unknown>
    const question = clamp(typeof turn.question === 'string' ? turn.question.trim() : '', MAX_TURN_CHARS)
    const answer = clamp(typeof turn.answer === 'string' ? turn.answer.trim() : '', MAX_TURN_CHARS)
    if (question === '' || answer === '') continue
    turns.push({ question, answer })
  }
  return turns.slice(-MAX_HISTORY_TURNS)
}

/** A short single-line label, or an empty string. */
function label(value: unknown): string {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  return trimmed === '' || trimmed.length > 40 ? '' : trimmed
}

/** Cut a string to a maximum number of UTF-16 code units. */
function clamp(value: string, max: number): string {
  return value.length > max ? value.slice(0, max) : value
}
