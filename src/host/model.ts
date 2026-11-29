/**
 * Model routing and NDJSON streaming for one analysis request.
 *
 * The route handlers know nothing about the model registry: everything that
 * touches `ctx.llm` lives here, so the streaming envelope is the only contract
 * a handler has to honour.
 *
 * @module @lemonsleet/dsh-selection-assistant/host/model
 */
import type { ErrorCode, StreamEvent } from '../shared/protocol.ts'
import { buildSystem, buildUser } from './prompt.ts'
import type { NormalizedRequest } from './request.ts'
import type { Settings } from './settings.ts'

/** The provider route that answers one request. */
export interface Route {
  readonly provider: string
  readonly model: string
  readonly reasoningEffort?: string
}

/**
 * The slice of `ctx.llm` this plugin uses.
 *
 * Declared structurally rather than imported from the shipped package: a plugin
 * must not depend on another package's TypeScript, and only these two members
 * are read.
 */
export interface LlmService {
  prepareCall(
    config: Route & Record<string, unknown>,
    signal?: AbortSignal,
  ): Promise<PreparedCall>
  stream?(options: Record<string, unknown>): AsyncIterable<unknown>
}

/** A prepared call bound to one adapter registration. */
export interface PreparedCall {
  readonly config: Record<string, unknown>
  stream(options: Record<string, unknown>): AsyncIterable<StreamChunk>
}

/** The chunk shapes this plugin reads; anything else is ignored. */
export interface StreamChunk {
  readonly type: string
  readonly text?: string
  readonly reason?: { readonly kind?: string; readonly failure?: { readonly message?: string } }
}

/** The Host context members this plugin reads. */
export interface HostContext {
  readonly connection: {
    fetch: {
      register(route: FetchRoute): () => Promise<void>
    }
  }
  readonly llm?: LlmService
  get(name: string): unknown
  effect(setup: () => () => void, label?: string): void
  logger?: { warn?(message: string): void; info?(message: string): void }
  /**
   * The Host's structured logger, when this build exposes one.
   *
   * Optional and probed rather than required: the plugin works without it, and a
   * plugin that refuses to load because a logger is missing would be worse than
   * one that reports nothing.
   */
  readonly log?: (level: string, message: string) => void
}

/** One exact Fetch route, as `ctx.connection.fetch.register` accepts it. */
export interface FetchRoute {
  readonly path: string
  readonly methods: readonly string[]
  readonly requestBody: 'buffered' | 'streaming'
  fetch(request: Request): Promise<Response>
}

/** A tagged failure whose `code` the panel has copy for. */
export class PluginError extends Error {
  readonly code: ErrorCode | string

  constructor(code: ErrorCode | string, message: string) {
    super(message)
    this.name = 'PluginError'
    this.code = code
  }
}

/**
 * Resolve which model answers this request.
 *
 * A pinned row route wins; otherwise the profile's default selection is used,
 * so the panel follows whatever the reader picked for the conversation rather
 * than hard-coding a provider that may have no credential.
 *
 * @param ctx - Host context.
 * @param settings - resolved row configuration.
 * @returns the provider route.
 * @throws a {@link PluginError} with `E_NO_MODEL` when nothing resolves.
 */
export function resolveRoute(ctx: HostContext, settings: Settings): Route {
  if (settings.provider !== undefined && settings.model !== undefined) {
    return {
      provider: settings.provider,
      model: settings.model,
      ...settings.reasoningEffort === undefined ? {} : { reasoningEffort: settings.reasoningEffort },
    }
  }
  const defaults = ctx.get('agentDefaultModel') as
    | { currentSelection?: () => { provider?: unknown; model?: unknown; reasoningEffort?: unknown } }
    | undefined
  const selection = defaults?.currentSelection?.()
  if (selection === undefined || selection === null
    || typeof selection.provider !== 'string' || typeof selection.model !== 'string') {
    throw new PluginError(
      'E_NO_MODEL',
      'no model is selected; set provider and model in this plugin\'s configuration',
    )
  }
  return {
    provider: selection.provider,
    model: selection.model,
    ...typeof selection.reasoningEffort === 'string'
      ? { reasoningEffort: selection.reasoningEffort }
      : {},
  }
}

/**
 * Prepare one call, retrying without an explicit effort when the resolved route
 * does not accept it: a pinned effort can outlive the model that supported it.
 *
 * @param ctx - Host context with the model registry.
 * @param route - provider, model, and optional effort.
 * @param settings - resolved row configuration.
 * @param signal - caller cancellation and the request deadline.
 * @returns the registration-bound call handle.
 */
export async function prepareCall(
  ctx: HostContext,
  route: Route,
  settings: Settings,
  signal: AbortSignal,
): Promise<PreparedCall> {
  if (ctx.llm === undefined) {
    throw new PluginError('E_NO_LLM', 'the llm service is not available')
  }
  // Omitted rather than defaulted: a reasoning route may reject an explicit
  // `temperature`, and the plugin has no sampling preference to impose.
  const controls = {
    maxTokens: settings.maxTokens,
    ...settings.temperature === undefined ? {} : { temperature: settings.temperature },
  }
  try {
    return await ctx.llm.prepareCall({ ...route, ...controls }, signal)
  } catch (error) {
    if (route.reasoningEffort === undefined) throw error
    signal.throwIfAborted()
    try {
      return await ctx.llm.prepareCall(
        { provider: route.provider, model: route.model, ...controls },
        signal,
      )
    } catch {
      // The retry's own failure is usually less informative than the first one —
      // dropping the effort does not fix a missing adapter or a bad credential.
      // The original error is rethrown so the panel reports the real cause.
      throw error
    }
  }
}

/**
 * Stream one prepared call as NDJSON events.
 *
 * Envelope, one JSON object per line:
 *   `{ "type": "delta", "text": "..." }`  zero or more
 *   `{ "type": "done" }`                  exactly one, on success
 *   `{ "type": "error", "code": "...", "message": "..." }`  exactly one, on failure
 *
 * A failure arrives as a final event rather than a non-200 status whenever the
 * response has already started, so the panel can keep the half answer it
 * painted and offer a retry.
 *
 * @param call - the prepared call.
 * @param request - the normalized request.
 * @param signal - caller cancellation and the deadline.
 * @returns the response body.
 */
export function streamAnswer(
  call: PreparedCall,
  request: NormalizedRequest,
  signal: AbortSignal,
  ctx?: HostContext,
  onTrace?: (line: string) => void,
): ReadableStream<Uint8Array> {
  const messages = [{ role: 'user', content: [{ type: 'text', text: buildUser(request) }] }]
  const system = buildSystem(request)
  return new ReadableStream<Uint8Array>({
    async start(controller): Promise<void> {
      const encoder = new TextEncoder()
      let closed = false
      /** When the stream loop opened, for the first-delta latency line. */
      const startedAt = Date.now()
      /** Whether any text reached the reader; see the `max-tokens` guard below. */
      let emitted = false
      /** First-chunk latency, logged once so a "no streaming" report is checkable. */
      let firstDeltaAt = 0
      let deltaCount = 0
      let reasoningCount = 0
      const send = (event: StreamEvent): void => {
        if (closed) return
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`))
        } catch {
          // The reader went away; the loop below stops on the aborted signal.
        }
      }
      try {
        for await (const raw of call.stream({ ...call.config, system, messages, signal })) {
          const chunk = raw as StreamChunk
          if (chunk.type === 'text-delta' && typeof chunk.text === 'string') {
            send({ type: 'delta', text: chunk.text })
            emitted = true
            deltaCount += 1
            if (firstDeltaAt === 0) firstDeltaAt = Date.now()
          } else if (chunk.type === 'reasoning-delta' && typeof chunk.text === 'string') {
            // A reasoning route can spend the entire wait thinking before any
            // answer token. Without this line the panel sits on a skeleton for
            // that whole phase and then paints the answer in one burst — which
            // the reader reports as "streaming is not implemented". The thinking
            // is streamed (dimmed, apart from the answer) so the panel moves
            // from the first reasoning token.
            send({ type: 'reasoning', text: chunk.text })
            reasoningCount += 1
          }
          // `max-tokens` with nothing emitted is the one finish reason that must
          // not look like success: a reasoning model can spend the entire output
          // budget thinking and return an empty string, which the panel would
          // paint as a blank answer with no explanation. Reported as a failure so
          // the reader gets a reason and a retry.
          if (chunk.type === 'finish' && chunk.reason?.kind === 'max-tokens' && !emitted) {
            throw new PluginError(
              'E_TOO_LONG',
              'the model used the whole output budget without answering; retry or shorten the selection',
            )
          }
          if (chunk.type === 'finish' && chunk.reason?.kind === 'error') {
            throw new PluginError(
              'E_INTERNAL',
              chunk.reason.failure?.message ?? 'the model request failed',
            )
          }
        }
        signal.throwIfAborted()
        // One line per finished request: whether the stream actually moved
        // incrementally (first delta latency, chunk counts). This is the record
        // that separates "the panel does not repaint" from "the route never
        // streamed" without needing DevTools. It goes to the file log (readable
        // from the plugin directory) and the Host logger when one exists.
        try {
          const line = `stream ok firstDeltaMs=${firstDeltaAt === 0 ? '-' : firstDeltaAt - startedAt}`
            + ` deltas=${deltaCount} reasoning=${reasoningCount}`
          if (onTrace !== undefined) onTrace(line)
          if (typeof ctx?.log === 'function') ctx.log('info', `[selection-assistant] ${line}`)
          else if (typeof ctx?.logger?.info === 'function') ctx.logger.info(`[selection-assistant] ${line}`)
        } catch {
          // Diagnostics must never replace the answer they describe.
        }
        send({ type: 'done' })
      } catch (error) {
        // The panel only ever shows the mapped sentence, so the raw reason is
        // written here as well; otherwise a failure that happens mid-stream has no
        // trace anywhere.
        try {
          const code = classify(error, signal)
          const line = `[selection-assistant] stream failed code=${code} message=${messageOf(error)}`
          if (typeof ctx?.log === 'function') ctx.log('warn', line)
          else if (typeof ctx?.logger?.warn === 'function') ctx.logger.warn(line)
        } catch {
          // Diagnostics must never replace the failure they describe.
        }
        send({ type: 'error', code: classify(error, signal), message: messageOf(error) })
      } finally {
        closed = true
        try {
          controller.close()
        } catch {
          // Closing a stream whose reader already cancelled is not an error.
        }
      }
    },
  })
}

/**
 * Sort a failure into the codes the panel has copy for.
 *
 * DSH's own `LlmError` codes are a shared taxonomy (`NO_ADAPTER`,
 * `UNSUPPORTED_REASONING_EFFORT`, `AUTH`, …), *not* the `E_*` set this panel
 * defines. Only accepting `E_*` meant every real model failure was classified as
 * `E_INTERNAL` and the panel lost the ability to say which one it was.
 *
 * @param error - the thrown value.
 * @param signal - the request signal.
 * @returns an `E_*` code.
 */
export function classify(error: unknown, signal?: AbortSignal): string {
  if (signal?.aborted === true) return 'E_TIMEOUT'
  if (error !== null && typeof error === 'object') {
    const code = (error as { code?: unknown }).code
    if (typeof code === 'string') {
      // Already one of ours.
      if (code.startsWith('E_')) return code
      // The host's taxonomy, mapped onto the copy this panel has.
      const mapped = HOST_CODES[code]
      if (mapped !== undefined) return mapped
      if (/rate/iu.test(code)) return 'E_RATE_LIMIT'
      if (/auth|key|credential|unauthor/iu.test(code)) return 'E_AUTH'
      if (/no_adapter|unsupported/iu.test(code)) return 'E_NO_MODEL'
      if (/timeout|aborted/iu.test(code)) return 'E_TIMEOUT'
    }
  }
  const text = messageOf(error)
  if (/rate.?limit|too many requests|429/iu.test(text)) return 'E_RATE_LIMIT'
  if (/unauthor|invalid.{0,20}key|credential|401|403/iu.test(text)) return 'E_AUTH'
  if (/no adapter registered|unsupported reasoning/iu.test(text)) return 'E_NO_MODEL'
  if (/timeout|timed out/iu.test(text)) return 'E_TIMEOUT'
  if (/content|body|empty|no text/iu.test(text)) return 'E_EMPTY'
  return 'E_INTERNAL'
}

/** DSH's own failure codes, mapped onto the copy this panel ships. */
const HOST_CODES: Record<string, string> = {
  AUTH: 'E_AUTH',
  INVALID_API_KEY: 'E_AUTH',
  RATE_LIMIT: 'E_RATE_LIMIT',
  TIMEOUT: 'E_TIMEOUT',
  ABORTED: 'E_TIMEOUT',
  NO_ADAPTER: 'E_NO_MODEL',
  UNSUPPORTED_REASONING_EFFORT: 'E_NO_MODEL',
  INVALID_CATALOG: 'E_NO_MODEL',
  CONTEXT_OVERFLOW: 'E_TOO_LONG',
  INVALID_REQUEST: 'E_INTERNAL',
}

/**
 * Readable failure text without leaking a provider payload.
 * @param error - the thrown value.
 * @returns one line of text.
 */
export function messageOf(error: unknown): string {
  if (error instanceof Error && error.message !== '') return error.message.split('\n')[0] ?? ''
  if (typeof error === 'string' && error !== '') return error.split('\n')[0] ?? ''
  return 'the model request failed'
}
