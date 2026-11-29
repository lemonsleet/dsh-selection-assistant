/**
 * Host half of the Selection assistant bundle.
 *
 * Two owner-only routes:
 *
 * - `GET  /api/selection-assistant/health` reports whether a model route
 *   resolves, so the panel can explain a dead route instead of failing on the
 *   first word the reader selects.
 * - `POST /api/selection-assistant/run` turns a selection into a streamed
 *   answer — a translation, an explanation, or the answer to a follow-up.
 *   The body is NDJSON (`delta` / `done` / `error`) so the panel paints tokens
 *   as they arrive and keeps a half answer when the stream fails.
 *
 * The Host holds no session state: each request carries everything the model
 * needs, which is why the panel works in any conversation without subscribing
 * to the session log.
 *
 * @module @lemonsleet/dsh-selection-assistant
 */
import { HEALTH_ROUTE, RUN_ROUTE } from './shared/protocol.ts'
import type { HostContext } from './host/model.ts'
import { healthResponse, runResponse, trace } from './host/routes.ts'
import { readSettings } from './host/settings.ts'

/** Cordis function-plugin name. */
export const name = 'selection-assistant'

/** The route carrier and the model registry this plugin needs to run at all. */
export const inject = ['llm', 'connection']

/** The row's configuration shape; every field is optional. */
export interface Config {
  provider?: string
  model?: string
  reasoningEffort?: string
  maxTokens?: number
  temperature?: number
  timeoutMs?: number
  contextChars?: number
  enabled?: boolean
}

/**
 * Register the analysis routes for this plugin's lifetime.
 * @param ctx - Host context carrying `connection` and `llm`.
 * @param config - the row's configuration; every field is optional.
 */
export function apply(ctx: HostContext, config?: Config): void {
  const settings = readSettings(config)

  // Recorded at load time, before any request. This line is what separates the
  // two failure modes that look identical on screen: "the Host half never
  // mounted, so the route is a 404" and "the route works but the model call
  // fails". Without it there is no way to tell them apart from outside.
  trace(`apply: mounting routes llm=${ctx.llm !== undefined}`
    + ` provider=${settings.provider ?? 'auto'} model=${settings.model ?? 'auto'}`)

  ctx.effect(() => ctx.connection.fetch.register({
    path: RUN_ROUTE,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => runResponse(ctx, settings, request),
  }), `selection-assistant: POST ${RUN_ROUTE}`)

  ctx.effect(() => ctx.connection.fetch.register({
    path: HEALTH_ROUTE,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: async () => healthResponse(ctx, settings),
  }), `selection-assistant: GET ${HEALTH_ROUTE}`)

  trace('apply: both routes registered')
}
