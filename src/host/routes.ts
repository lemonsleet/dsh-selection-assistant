/**
 * The two owner-only Fetch routes.
 *
 * Both authenticate through the composition's `connection` service: exact Fetch
 * routes reach them only for the owner Peer, so no request-supplied identity is
 * trusted here. Shape and bounds are validated before any model work.
 *
 * @module @lemonsleet/dsh-selection-assistant/host/routes
 */
import { appendFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { MAX_BODY_BYTES, type HealthSnapshot, type RunRequest } from '../shared/protocol.ts'
import {
  classify,
  messageOf,
  prepareCall,
  resolveRoute,
  streamAnswer,
  type HostContext,
} from './model.ts'
import { parseRequest } from './request.ts'
import type { Settings } from './settings.ts'

/**
 * Where diagnostics are appended.
 *
 * Resolved beside the built `index.js`, so it lands in the plugin's own directory
 * and never depends on the Host's working directory.
 */
const DIAGNOSTIC_LOG = fileURLToPath(new URL('./selection-assistant.log', import.meta.url))

/**
 * Append one diagnostic line.
 *
 * The Host's own log is only reachable through the authenticated GUI, and a
 * failure that cannot be read is a failure that cannot be fixed. A plain
 * append-only file beside the plugin costs nothing and is always readable.
 *
 * @param line - the line to record; a timestamp is prepended.
 */
export function trace(line: string): void {
  try {
    appendFileSync(DIAGNOSTIC_LOG, `${new Date().toISOString()} [selection-assistant] ${line}\n`)
  } catch {
    // A missing or read-only log must never break the plugin.
  }
}

/** One JSON response, never cached. */
export function json(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

/** Either a decoded body or the refusal that stands in for it. */
type Decoded = { body?: unknown; response?: Response }

/**
 * Decode a JSON body, refusing the shapes every route rejects first.
 * @param request - the authenticated Fetch request.
 * @returns either the decoded body or the response to send instead.
 */
async function readJsonBody(request: Request): Promise<Decoded> {
  if (request.method !== 'POST') return { response: json(405, { error: 'method not allowed' }) }
  // `split(';', 1)[0]` is typed as possibly undefined under
  // `noUncheckedIndexedAccess`, and it genuinely can be empty; the `?? ''`
  // covers the case without a cast.
  const mediaType = String(request.headers.get('content-type') ?? '')
    .split(';', 1)[0]?.trim().toLowerCase() ?? ''
  if (mediaType !== 'application/json') {
    return { response: json(415, { error: 'content-type must be application/json' }) }
  }
  const declared = Number(request.headers.get('content-length') ?? '0')
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    return { response: json(413, { error: 'request body is too large', code: 'E_TOO_LONG' }) }
  }
  try {
    return { body: await request.json() }
  } catch {
    return { response: json(400, { error: 'request body must be JSON', code: 'E_EMPTY' }) }
  }
}

/**
 * Report readiness so the panel can explain a dead route before it is used.
 * @param ctx - Host context.
 * @param settings - resolved row configuration.
 * @returns the health payload.
 */
export function healthResponse(ctx: HostContext, settings: Settings): Response {
  let provider = settings.provider ?? ''
  let model = settings.model ?? ''
  let reason = ''
  if (provider === '' || model === '') {
    try {
      const route = resolveRoute(ctx, settings)
      provider = route.provider
      model = route.model
    } catch (error) {
      reason = messageOf(error)
    }
  }
  const snapshot: HealthSnapshot = {
    ok: settings.enabled && reason === '',
    enabled: settings.enabled,
    provider,
    model,
    llm: ctx.llm !== undefined,
    ...reason === '' ? {} : { reason },
  }
  // The readiness answer is the first thing worth having on record: it says
  // whether the profile resolves a route at all, which is the difference between
  // "the plugin is broken" and "no model is configured".
  trace(`health enabled=${snapshot.enabled} llm=${snapshot.llm}`
    + ` provider=${provider === '' ? '-' : provider} model=${model === '' ? '-' : model}`
    + ` ok=${snapshot.ok}${reason === '' ? '' : ` reason=${reason}`}`)
  return json(200, snapshot)
}

/**
 * Answer one analysis request: validate, resolve a model route, then stream.
 *
 * @param ctx - Host context with `llm` and the default-model service.
 * @param settings - resolved row configuration.
 * @param request - the authenticated Fetch request.
 * @returns the NDJSON stream, or a JSON refusal before any token.
 */
export async function runResponse(
  ctx: HostContext,
  settings: Settings,
  request: Request,
): Promise<Response> {
  if (!settings.enabled) {
    return json(503, { error: 'the selection assistant is disabled', code: 'E_INTERNAL' })
  }
  const decoded = await readJsonBody(request)
  if (decoded.response !== undefined) return decoded.response

  const parsed = parseRequest(decoded.body)
  if (parsed.error !== undefined) {
    return json(400, { error: parsed.error, code: 'E_EMPTY' })
  }

  let route
  try {
    route = resolveRoute(ctx, settings)
  } catch (error) {
    report(ctx, 'run: no model route', error, '')
    return json(503, { error: messageOf(error), code: classify(error) })
  }

  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(settings.timeoutMs)])
  let call
  try {
    call = await prepareCall(ctx, route, settings, signal)
  } catch (error) {
    // Logged as well as returned. The panel only ever sees the mapped sentence, so
    // without a line here a rejected reasoning effort and a missing adapter are
    // indistinguishable from the outside — which is exactly how "it never
    // connects" survived several rounds of looking at the screen.
    report(ctx, 'run: prepareCall failed', error, `${route.provider}/${route.model}`)
    return json(502, { error: messageOf(error), code: classify(error, signal) })
  }

  return new Response(streamAnswer(call, parsed.request, signal, ctx, trace), {
    status: 200,
    headers: {
      'content-type': 'application/x-ndjson; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  })
}

/**
 * Write one diagnostic line about a failed request.
 *
 * Best-effort: a Host without a logger, or a logger that throws, must not turn a
 * diagnosable failure into an undiagnosable one.
 *
 * @param ctx - Host context.
 * @param label - what was being attempted.
 * @param error - the thrown value.
 * @param route - the provider/model involved, when one resolved.
 */
function report(ctx: HostContext, label: string, error: unknown, route: string): void {
  const code = error !== null && typeof error === 'object'
    ? String((error as { code?: unknown }).code ?? '')
    : ''
  const detail = `[selection-assistant] ${label}`
    + `${route === '' ? '' : ` route=${route}`}`
    + `${code === '' ? '' : ` code=${code}`}`
    + ` message=${messageOf(error)}`
  // Written to a file as well as the Host log: see `trace`.
  trace(`${label}${route === '' ? '' : ` route=${route}`}`
    + `${code === '' ? '' : ` code=${code}`} message=${messageOf(error)}`)
  try {
    if (typeof ctx.log === 'function') ctx.log('warn', detail)
    else if (typeof ctx.logger?.warn === 'function') ctx.logger.warn(detail)
  } catch {
    // Diagnostics must never be the reason a request fails.
  }
}

/** Re-exported for the request type the browser posts; keeps the two ends aligned. */
export type { RunRequest }
