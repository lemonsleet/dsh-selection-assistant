/**
 * Row configuration for the selection assistant.
 *
 * Only values the Host actually reads live here. Panel geometry, trigger delay
 * and the default mode are browser-side preferences: putting them in `Config`
 * would force a reader to edit a profile patch to change a 50 ms delay.
 *
 * The shape is declared as a Cordis `Config` schema in `index.ts`, so the
 * Loader validates the row before `apply` ever runs.
 *
 * @module @lemonsleet/dsh-selection-assistant/host/settings
 */

/** Fully resolved configuration: every optional field has been decided. */
export interface Settings {
  /** Pinned provider route, when the row names one. */
  readonly provider?: string
  /** Pinned model id, when the row names one. */
  readonly model?: string
  /** Explicit reasoning effort; falls back to the route's own default. */
  readonly reasoningEffort?: string
  /** Output ceiling per answer. */
  readonly maxTokens: number
  /**
   * Sampling temperature, only when the row asks for one.
   *
   * Optional on purpose. Reasoning routes commonly reject an explicit
   * `temperature`, and this plugin has no opinion about sampling: omitting the
   * field lets the route use its own default, while forcing one turned every
   * translate into "the model was unreachable".
   */
  readonly temperature?: number
  /** End-to-end deadline, including the first token. */
  readonly timeoutMs: number
  /** Characters of surrounding prose sent with the selection. */
  readonly contextChars: number
  /** Master switch; a disabled row answers `503` rather than disappearing. */
  readonly enabled: boolean
}

/**
 * Normalize the loader row's `config` into a complete, validated shape.
 *
 * The schema has already coerced types; this pass only supplies defaults for a
 * row that omitted fields, and refuses obviously unusable numbers so a typo in
 * a profile patch cannot become a stalled request.
 *
 * @param config - the row configuration, possibly empty or absent.
 * @returns resolved settings.
 */
export function readSettings(config?: unknown): Settings {
  const source = config !== null && typeof config === 'object'
    ? config as Record<string, unknown>
    : {}
  return {
    provider: nonEmpty(source.provider),
    model: nonEmpty(source.model),
    reasoningEffort: nonEmpty(source.reasoningEffort),
    // Generous on purpose. This build routes to reasoning models, and a thinking
    // turn is billed against the same ceiling as the visible answer: at 1200 a
    // high-effort model could spend the whole budget thinking and emit nothing,
    // which reached the panel as a successful-but-empty answer.
    maxTokens: positive(source.maxTokens, 4096),
    // Undefined unless the row names one: see the field comment. A reasoning
    // route that rejects `temperature` is common enough that defaulting it made
    // the plugin look broken on this machine's own configuration.
    temperature: optionalFinite(source.temperature),
    // A reasoning model at high effort routinely needs more than a minute for a
    // paragraph, and a premature deadline looked exactly like a dead provider.
    timeoutMs: positive(source.timeoutMs, 120000),
    contextChars: nonNegative(source.contextChars, 1200),
    enabled: source.enabled !== false,
  }
}

/** A trimmed non-empty string, or undefined. */
function nonEmpty(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined
}

/** A finite number above zero, else the fallback. */
function positive(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback
}

/** A finite number at or above zero, else the fallback. */
function nonNegative(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback
}

/** A finite number, else the fallback. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

/** A finite number, or undefined when the row did not name one. */
function optionalFinite(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}
