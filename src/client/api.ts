/**
 * The browser half's only way out to the Host.
 *
 * Three jobs, all of them about turning a transport into something the panel can
 * render: post a request, split the NDJSON answer stream into deltas, and turn
 * every failure — transport, HTTP, or model — into a sentence a reader can act
 * on. No error text from a provider ever reaches the screen unmapped.
 *
 * @module @lemonsleet/dsh-selection-assistant/client/api
 */
import {
  HEALTH_ROUTE,
  RUN_ROUTE,
  type ErrorCode,
  type HealthSnapshot,
  type RunRequest,
  type StreamEvent,
} from '../shared/protocol.ts'

/**
 * The page's own transport, when the shell provides one.
 *
 * Only `fetch` is used here. `streamBaseUrl` is deliberately ignored: in the
 * desktop app it is the Host's **HTTP** origin, and it exists for the WebSocket
 * carrier, which cannot ride the page's scheme. Sending an ordinary request there
 * turns it into a cross-origin request from `dsh-app://app` to `http://127.0.0.1:*`,
 * which the browser refuses outright — that is the `Failed to fetch` this file
 * once produced. A plain same-document `fetch` is the correct call in the desktop
 * app, because the scheme handler forwards it to the Host and injects the cookie
 * (see `forwardWebRequest` in the shell's main process).
 */
interface PageTransport {
  fetch?(input: string, init?: RequestInit): Promise<Response>
}

/** The shell's transport, if this page has one. */
function transportOf(): PageTransport | undefined {
  const candidate = (globalThis as { __DSH_TRANSPORT__?: PageTransport }).__DSH_TRANSPORT__
  return candidate !== undefined && typeof candidate === 'object' ? candidate : undefined
}

/**
 * Send one request, staying on the document's own origin.
 *
 * The shell's transport is preferred when it exposes a `fetch` (its RPC layer
 * builds the same relative reference), and a plain `fetch` otherwise. Both resolve
 * against `document.baseURI`, so the request keeps the page's own scheme: under
 * `dsh-app://app` the shell forwards it to the Host with credentials attached, and
 * under the HTTP listener it is an ordinary same-origin call.
 *
 * @param route - the absolute route the Host registered.
 * @param init - the request options.
 * @returns the response.
 */
function send(route: string, init: RequestInit): Promise<Response> {
  // Relative, exactly as the shell's own RPC layer writes it. Never absolutized
  // against `streamBaseUrl`: that would leave the page's origin and be refused.
  const target = route.replace(/^\/+/u, '')
  const transport = transportOf()
  if (typeof transport?.fetch === 'function') return transport.fetch(target, init)
  return fetch(target, init)
}

/**
 * Where this page thinks it is, for a failure report.
 *
 * A request that never reaches the Host is almost always a URL problem, and the
 * URL depends on the document's own base and origin — which differ between the
 * HTTP listener and the desktop's `dsh-app://app` scheme. Reporting both is what
 * turns "unreachable" into something actionable.
 *
 * @param route - the route that was attempted.
 * @returns a one-line description of the transport context.
 */
export function transportContext(route: string): string {
  try {
    const transport = transportOf()
    const base = typeof document === 'undefined' ? '-' : document.baseURI
    const origin = typeof location === 'undefined' ? '-' : location.origin
    return `route=${route} base=${base} origin=${origin}`
      + ` shellTransport=${transport === undefined ? 'absent' : 'present'}`
      + ` shellFetch=${typeof transport?.fetch === 'function' ? 'yes' : 'no'}`
  } catch {
    return `route=${route} (context unavailable)`
  }
}

/** Copy for each code the Host can send. */
export const FAILURE_TEXT: Record<ErrorCode, string> = {
  E_NO_LLM: 'The model service is not available in this build.',
  E_NO_MODEL: 'No model is selected. Pick one in the composer, then retry.',
  E_AUTH: 'The model route rejected its credentials. Check the provider settings.',
  E_RATE_LIMIT: 'The model route is rate limiting. Wait a moment, then retry.',
  E_TIMEOUT: 'The answer took too long and was stopped.',
  E_EMPTY: 'There was nothing to analyse in that selection.',
  E_TOO_LONG: 'That selection is too long to analyse at once. Select less.',
  E_TRANSPORT: 'The request never reached the Host.',
  E_CLIENT: 'The panel could not build that request.',
  E_INTERNAL: 'The answer failed. Retrying keeps your selection.',
}

/** A failure with copy already chosen. */
export interface AnswerFailure {
  readonly message: string
  readonly code: ErrorCode | string
}

/**
 * Turn whatever went wrong into a sentence plus a code.
 *
 * The Host's own one-line reason is kept whenever it has one, *including* for a
 * code that has copy. Dropping it was a real defect: every failure then read
 * "the model was unreachable", so a missing model, a rejected reasoning effort
 * and an expired credential were indistinguishable — and the one line that would
 * have said which was thrown away right here.
 *
 * @param code - the Host's code, when there was one.
 * @param detail - the Host's message, when there was one.
 * @param fallback - the sentence to use when the code is unrecognized.
 * @returns the failure to display.
 */
export function failureOf(
  code: string | undefined,
  detail: string | undefined,
  fallback: string = FAILURE_TEXT.E_INTERNAL,
): AnswerFailure {
  const reason = typeof detail === 'string' ? detail.trim() : ''
  const known = code !== undefined && code in FAILURE_TEXT
  const base = known ? FAILURE_TEXT[code as ErrorCode] : fallback
  // The reason goes on its own line rather than in parentheses: it is usually a
  // whole sentence from the provider ("no adapter registered for provider …").
  const message = reason === '' ? base : `${base}\n${reason}`
  return { message, code: code ?? 'E_INTERNAL' }
}

/**
 * Split a text stream into NDJSON events.
 *
 * A chunk boundary can land mid-line, so the parser buffers the tail until the
 * newline arrives. That is the only reason this is not a `split('\n')`.
 *
 * @param stream - the response body.
 * @returns one event per completed line.
 */
export async function* readEvents(stream: ReadableStream<Uint8Array>): AsyncGenerator<StreamEvent> {
  const reader = stream.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let index = buffer.indexOf('\n')
      while (index >= 0) {
        const line = buffer.slice(0, index).trim()
        buffer = buffer.slice(index + 1)
        index = buffer.indexOf('\n')
        if (line === '') continue
        const event = parseEvent(line)
        if (event !== null) yield event
      }
    }
    const tail = buffer.trim()
    if (tail !== '') {
      const event = parseEvent(tail)
      if (event !== null) yield event
    }
  } finally {
    try {
      reader.releaseLock()
    } catch {
      // A cancelled stream may already have released the lock.
    }
  }
}

/**
 * Parse one NDJSON line.
 * @param line - one JSON object as text.
 * @returns the event, or null when the line is not one this panel understands.
 */
export function parseEvent(line: string): StreamEvent | null {
  let value: unknown
  try {
    value = JSON.parse(line)
  } catch {
    return null
  }
  if (value === null || typeof value !== 'object') return null
  const event = value as Record<string, unknown>
  if (event.type === 'delta' && typeof event.text === 'string') {
    return { type: 'delta', text: event.text }
  }
  if (event.type === 'reasoning' && typeof event.text === 'string') {
    return { type: 'reasoning', text: event.text }
  }
  if (event.type === 'done') return { type: 'done' }
  if (event.type === 'error') {
    return {
      type: 'error',
      code: typeof event.code === 'string' ? event.code : 'E_INTERNAL',
      message: typeof event.message === 'string' ? event.message : '',
    }
  }
  return null
}

/** One finished answer, or the failure that stopped it. */
export type AnswerOutcome =
  | { readonly ok: true; readonly text: string }
  | {
      readonly ok: false
      readonly failure: AnswerFailure
      /** Transport facts, set when the request never left the page. */
      readonly transport?: string
    }

/**
 * Run one analysis request and stream its answer.
 *
 * @param request - the bounded request body.
 * @param onDelta - called with the accumulated answer after each token.
 * @param signal - cancellation; an aborted request returns `ok: false` with a
 *   `stopped` flag so the panel can keep the half answer.
 * @param onReasoning - called with the accumulated thinking after each reasoning
 *   token. Reasoning routes think before they answer; without this the panel
 *   shows a skeleton for the whole thinking phase and the answer then arrives in
 *   one burst, which reads as "streaming is not implemented".
 * @returns the finished answer or the failure.
 */
export async function runAction(
  request: RunRequest,
  onDelta: (accumulated: string) => void,
  signal: AbortSignal,
  onReasoning?: (accumulated: string) => void,
): Promise<AnswerOutcome> {
  let response: Response
  try {
    response = await send(RUN_ROUTE, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(request),
      signal,
      credentials: 'same-origin',
    })
  } catch (error) {
    if (signal.aborted) return { ok: false, failure: { message: 'Stopped.', code: 'stopped' } }
    // The transport failure is reported with its own message. A `fetch` rejection
    // here means the request never left the page — a blocked scheme, a CSP
    // refusal, a bad URL — which is a completely different fault from the model
    // refusing, and the panel must not blame the model for it.
    const detail = messageOf(error)
    return {
      ok: false,
      failure: {
        message: detail === '' ? 'the request could not be sent' : `the request could not be sent: ${detail}`,
        code: 'E_TRANSPORT',
      },
      transport: transportContext(RUN_ROUTE),
    }
  }

  if (!response.ok) {
    const body = await readJsonSafely(response)
    return { ok: false, failure: failureOf(body?.code, body?.error) }
  }
  if (response.body === null) {
    return { ok: false, failure: failureOf('E_INTERNAL', undefined) }
  }

  let answer = ''
  let reasoning = ''
  try {
    for await (const event of readEvents(response.body)) {
      if (event.type === 'reasoning') {
        reasoning += event.text
        onReasoning?.(reasoning)
        continue
      }
      if (event.type === 'delta') {
        answer += event.text
        onDelta(answer)
        continue
      }
      if (event.type === 'error') {
        return { ok: false, failure: failureOf(event.code, event.message) }
      }
      return { ok: true, text: answer }
    }
  } catch (error) {
    if (signal.aborted) return { ok: false, failure: { message: 'Stopped.', code: 'stopped' } }
    return { ok: false, failure: failureOf(undefined, messageOf(error)) }
  }
  // The stream ended without a terminal event: a dropped connection. The half
  // answer is still worth showing, so it is reported as a failure carrying the
  // text the panel already painted.
  return signal.aborted
    ? { ok: false, failure: { message: 'Stopped.', code: 'stopped' } }
    : { ok: false, failure: failureOf('E_INTERNAL', 'the answer stream ended early') }
}

/**
 * Read readiness facts from the Host.
 * @param signal - cancellation.
 * @returns the snapshot, or null when the route is not reachable.
 */
export async function readHealth(signal: AbortSignal): Promise<HealthSnapshot | null> {
  try {
    const response = await send(HEALTH_ROUTE, { signal, credentials: 'same-origin' })
    if (!response.ok) return null
    return await response.json() as HealthSnapshot
  } catch {
    return null
  }
}

/** Read a JSON error body, tolerating a non-JSON one. */
async function readJsonSafely(response: Response): Promise<{ code?: string; error?: string } | null> {
  try {
    const value = await response.json()
    if (value === null || typeof value !== 'object') return null
    const body = value as Record<string, unknown>
    return {
      code: typeof body.code === 'string' ? body.code : undefined,
      error: typeof body.error === 'string' ? body.error : undefined,
    }
  } catch {
    return null
  }
}

/** A short message from an unknown thrown value. */
function messageOf(error: unknown): string {
  if (error instanceof Error && error.message !== '') return error.message
  return ''
}
