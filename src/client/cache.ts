/**
 * Answer cache and in-flight invalidation.
 *
 * SPEC §12.7 lists four cost controls that a "direct open" mode would otherwise
 * make ruinous. Three of them live here:
 *
 *  - **selection de-duplication** and **result caching**: the same passage,
 *    translated twice, is one request. This is the largest saving in practice,
 *    because a term in a document gets selected again and again.
 *  - **generation-stamped cancellation**: a superseded selection must *abort* its
 *    request, not merely ignore the reply — an ignored reply still costs money.
 *
 * Deliberately free of timers and DOM so the rules are testable: the cache is a
 * plain map and the generation guard is a number comparison.
 *
 * @module @lemonsleet/dsh-selection-assistant/client/cache
 */
import type { RunRequest } from '../shared/protocol.ts'

/** How many answers to keep. Small on purpose: this is a session convenience. */
const MAX_ENTRIES = 32

/** A cached answer. */
interface Entry {
  readonly text: string
  /** Insertion order, for eviction. */
  readonly at: number
}

/** The cache key for one request: everything that changes the answer. */
export function cacheKey(request: Pick<RunRequest, 'action' | 'text' | 'context' | 'question'>): string {
  // The context is part of the key because the same word in a different paragraph
  // deserves a different answer; leaving it out would serve a stale gloss.
  return [
    request.action,
    request.text,
    request.question ?? '',
    request.context ?? '',
  ].join('\u0000')
}

/** A bounded answer cache. */
export class AnswerCache {
  private readonly entries = new Map<string, Entry>()
  private clock = 0

  /**
   * Read one answer.
   * @param key - from {@link cacheKey}.
   * @returns the cached text, or undefined on a miss.
   */
  get(key: string): string | undefined {
    const hit = this.entries.get(key)
    if (hit === undefined) return undefined
    // Refresh recency so a repeatedly used term is not evicted by a one-off.
    this.entries.delete(key)
    this.entries.set(key, { text: hit.text, at: this.clock += 1 })
    return hit.text
  }

  /**
   * Store one answer, evicting the least recently used when full.
   * @param key - from {@link cacheKey}.
   * @param text - the finished answer.
   */
  set(key: string, text: string): void {
    if (text === '') return
    this.entries.delete(key)
    this.entries.set(key, { text, at: this.clock += 1 })
    while (this.entries.size > MAX_ENTRIES) {
      const oldest = this.entries.keys().next()
      if (oldest.done === true) break
      this.entries.delete(oldest.value)
    }
  }

  /** Forget everything; used when the plugin is disposed. */
  clear(): void {
    this.entries.clear()
  }

  /** How many answers are held, for the tests and for diagnostics. */
  get size(): number {
    return this.entries.size
  }
}

/**
 * One generation counter that invalidates in-flight work.
 *
 * Every selection bump invalidates everything started before it. A callback
 * captures the generation it was created under and compares before dispatching —
 * and the aborted controller is what stops the upstream request from being paid
 * for. Both halves are needed: ignoring a reply without aborting still costs.
 */
export class Generation {
  private current = 0
  private controller: AbortController | null = null

  /** Begin a new generation, aborting whatever the previous one had in flight. */
  begin(): AbortSignal {
    this.controller?.abort()
    const next = new AbortController()
    this.controller = next
    this.current += 1
    return next.signal
  }

  /** The generation a caller should carry. */
  get value(): number {
    return this.current
  }

  /**
   * Whether a reply still belongs to the live generation.
   * @param generation - the value captured when the request started.
   * @returns true when the reply may be used.
   */
  isCurrent(generation: number): boolean {
    return generation === this.current
  }

  /** Abort anything in flight; used on close and on dispose. */
  cancel(): void {
    this.controller?.abort()
    this.controller = null
    this.current += 1
  }
}
