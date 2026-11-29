/**
 * Cost-control tests.
 *
 * SPEC §12 makes cost control the highest-priority requirement, and its three
 * engineering rules are the kind that fail silently: a cache that never hits, or
 * a generation guard that lets a stale reply through, looks exactly like working
 * software until the bill arrives.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AnswerCache, cacheKey, Generation } from '../src/client/cache.ts'

test('the same request hashes to the same key, a different one does not', () => {
  const base = { action: 'translate' as const, text: 'dirty', context: 'a passage' }
  assert.equal(cacheKey(base), cacheKey({ ...base }))
  assert.notEqual(cacheKey(base), cacheKey({ ...base, text: 'other' }))
  assert.notEqual(cacheKey(base), cacheKey({ ...base, context: 'another passage' }))
  assert.notEqual(cacheKey(base), cacheKey({ ...base, action: 'explain' }))
})

test('the context is part of the key, so one word in two passages is two answers', () => {
  // Serving the first passage's gloss for the second would be a confidently wrong
  // answer, which is worse than a second request.
  const a = cacheKey({ action: 'explain', text: 'key', context: 'about React lists' })
  const b = cacheKey({ action: 'explain', text: 'key', context: 'about a piano' })
  assert.notEqual(a, b)
})

test('a cache hit returns the stored answer', () => {
  const cache = new AnswerCache()
  cache.set('k', 'coordination')
  assert.equal(cache.get('k'), 'coordination')
  assert.equal(cache.get('missing'), undefined)
})

test('an empty answer is never cached', () => {
  // Caching a failure as an empty string would make the retry silently succeed
  // with nothing, which is the worst possible outcome for a retry button.
  const cache = new AnswerCache()
  cache.set('k', '')
  assert.equal(cache.get('k'), undefined)
  assert.equal(cache.size, 0)
})

test('the cache is bounded and evicts the least recently used', () => {
  const cache = new AnswerCache()
  for (let index = 0; index < 40; index += 1) cache.set(`k${index}`, `v${index}`)
  assert.ok(cache.size <= 32, 'the cache must not grow without limit')
  // The most recent survive; the oldest are gone.
  assert.equal(cache.get('k39'), 'v39')
  assert.equal(cache.get('k0'), undefined)
})

test('reading an entry makes it survive eviction', () => {
  const cache = new AnswerCache()
  cache.set('keep', 'v')
  // Fill past capacity while touching `keep` each round.
  for (let index = 0; index < 40; index += 1) {
    cache.set(`k${index}`, `v${index}`)
    assert.equal(cache.get('keep'), 'v')
  }
  assert.equal(cache.get('keep'), 'v', 'a repeatedly used term must not be evicted')
})

test('starting a generation aborts the previous one', () => {
  const generations = new Generation()
  const first = generations.begin()
  assert.equal(first.aborted, false)
  generations.begin()
  assert.equal(first.aborted, true, 'the superseded request must actually abort')
})

test('a reply from a superseded generation is refused', () => {
  const generations = new Generation()
  const captured = generations.value
  assert.equal(generations.isCurrent(captured), true)
  generations.begin()
  assert.equal(generations.isCurrent(captured), false)
  // Ignoring the reply is not enough on its own; `begin` also aborted it.
})

test('cancelling invalidates everything in flight', () => {
  const generations = new Generation()
  const captured = generations.value
  generations.cancel()
  assert.equal(generations.isCurrent(captured), false)
})
