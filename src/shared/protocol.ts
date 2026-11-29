/**
 * Wire protocol shared by both halves of the bundle.
 *
 * Dependency-free on purpose: the Host imports it directly and the browser
 * bundle inlines it, so the two ends cannot drift apart on a route string or a
 * size bound — the kind of mismatch that only shows up as a runtime failure.
 *
 * @module @lemonsleet/dsh-selection-assistant/shared/protocol
 */

/** Owner-only route for streamed answers. Registered through `ctx.connection.fetch`. */
export const RUN_ROUTE = '/api/selection-assistant/run'

/** Owner-only route for readiness facts the panel shows before its first request. */
export const HEALTH_ROUTE = '/api/selection-assistant/health'

/** The three modes the panel offers, in segmented-control order. */
export const ACTIONS = ['translate', 'explain', 'ask'] as const

/** One mode of the panel. */
export type Action = (typeof ACTIONS)[number]

/**
 * What the browser may ask the Host for.
 *
 * `suggest` is not a mode: it is the request that fills the follow-up tab's empty
 * thread with questions derived from the selection. It travels on the same route
 * because it needs the same model, routing and cancellation.
 */
export type RequestAction = Action | 'suggest'

/** Longest selection forwarded to the model, in UTF-16 code units. */
export const MAX_TEXT_CHARS = 4000

/**
 * Above this length, sending needs a confirmation first.
 *
 * SPEC §12.7's last cost control. A selection this long is usually a mis-drag or
 * a whole block the reader meant to copy, and one such request can cost more than
 * a day of short ones. The panel shows the count and waits for a click.
 */
export const CONFIRM_TEXT_CHARS = 2000

/**
 * Context budget: the surrounding prose sent alongside the selection.
 *
 * A short selection ("dirty", "key stability") is ambiguous without the
 * paragraph it came from, and that paragraph is the only context the Host can
 * obtain without reading the session. Bounded so one huge code block cannot
 * crowd out the answer.
 */
export const MAX_CONTEXT_CHARS = 1200

/** Follow-up turns retained per request. */
export const MAX_HISTORY_TURNS = 6

/** Text budget for one history turn or one question. */
export const MAX_TURN_CHARS = 1000

/** Largest request body accepted by the Host, in bytes. */
export const MAX_BODY_BYTES = 256 * 1024

/**
 * Separator the translate prompt asks the model to emit between the translation
 * and its one-line context note.
 *
 * Both ends import this: the Host writes it into the prompt, the browser splits
 * the streamed answer on it. Kept here so the two cannot drift.
 */
export const NOTE_MARKER = '<<<NOTE>>>'

/** Panel width in CSS pixels, shared by layout and placement maths. */
export const PANEL_WIDTH = 420

/** Panel ceiling, matching the spec's 540px maximum height. */
export const PANEL_MAX_HEIGHT = 540

/** Below this height the panel scrolls rather than compressing further. */
export const PANEL_MIN_HEIGHT = 150

/** Gap between the selection and the panel. */
export const PANEL_GAP = 8

/** Keep-out band from the viewport edge. */
export const PANEL_MARGIN = 12

/**
 * Error codes the Host emits in a terminal NDJSON event.
 *
 * The panel maps these to human sentences; an unrecognized code falls back to a
 * generic sentence rather than leaking a provider payload onto the screen.
 */
export type ErrorCode =
  | 'E_NO_LLM'
  | 'E_NO_MODEL'
  | 'E_AUTH'
  | 'E_RATE_LIMIT'
  | 'E_TIMEOUT'
  | 'E_EMPTY'
  | 'E_TOO_LONG'
  /**
   * The request never reached the Host.
   *
   * Distinct from every model failure on purpose: a blocked scheme, a CSP
   * refusal, or an unreachable listener all fail before any model is involved,
   * and reporting them as "the model was unreachable" sends the reader looking in
   * the wrong place.
   */
  | 'E_TRANSPORT'
  /**
   * The plugin's own wiring threw.
   *
   * Distinct from a model failure so the reader is not sent to their model
   * settings over a bug in this code.
   */
  | 'E_CLIENT'
  | 'E_INTERNAL'

/** One historical follow-up turn, as the panel keeps it. */
export interface HistoryTurn {
  readonly question: string
  readonly answer: string
}

/** The body the panel posts to {@link RUN_ROUTE}. */
export interface RunRequest {
  readonly action: RequestAction
  readonly text: string
  readonly context?: string
  readonly question?: string
  readonly history?: readonly HistoryTurn[]
  readonly sourceLanguage?: string
  readonly targetLanguage?: string
  readonly answerLanguage?: string
  /** Interface language id, so suggested questions come back translated. */
  readonly locale?: string
}

/**
 * One line of the NDJSON answer stream.
 *
 * `reasoning` carries the model's thinking tokens. Reasoning-heavy routes (Trae,
 * DeepSeek reasoning models) can spend the whole visible wait thinking, and a
 * panel that forwards only `delta` sits on a skeleton until the answer arrives
 * in one burst — which reads as "streaming not implemented". The thinking is
 * streamed so the panel paints *something* during that phase, shown dimmed and
 * apart from the answer (SPEC: no rule forbids it, and "all model output should
 * stream" is the user's explicit requirement).
 */
export type StreamEvent =
  | { readonly type: 'delta'; readonly text: string }
  | { readonly type: 'reasoning'; readonly text: string }
  | { readonly type: 'done' }
  | { readonly type: 'error'; readonly code: string; readonly message: string }

/** The health payload the panel reads before its first request. */
export interface HealthSnapshot {
  readonly ok: boolean
  readonly enabled: boolean
  readonly provider: string
  readonly model: string
  readonly llm: boolean
  readonly reason?: string
}
