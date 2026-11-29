/**
 * Regression harness for the `answers.get is not a function` defect.
 *
 * It loads the REAL `AnswerCache` and `Generation` from source, wraps them in the
 * same `useRef` boxes the panel uses, and drives the exact sequence `run()` runs
 * before its first `fetch`: read the cache, read the generation, stream a delta,
 * store the answer. The old code called `answers.get(...)` on the ref box, which
 * threw on the first line and surfaced as "the model was unreachable".
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AnswerCache, cacheKey, Generation } from '../src/client/cache.ts'

/** A `useRef` box, without React. */
function useRef(value) {
  return { current: value }
}

test('the run() pre-flight path works through refs, not on the ref object', () => {
  // Exactly the two boxes `index.ts` creates.
  const answers = useRef(new AnswerCache())
  const generations = useRef(new Generation())

  const request = { action: 'translate', text: 'dirty', context: 'a passage' }
  const key = cacheKey(request)

  // 1. The cache read that used to throw.
  assert.equal(answers.current.get(key), undefined)

  // 2. The generation read that used to throw.
  const generation = generations.current.value
  assert.equal(typeof generation, 'number')

  // 3. A delta from the live generation is accepted.
  assert.equal(generations.current.isCurrent(generation), true)

  // 4. The answer is stored, and a second read hits the cache.
  answers.current.set(key, 'dirty -> 脏')
  assert.equal(answers.current.get(key), 'dirty -> 脏')

  // 5. A superseded selection invalidates the in-flight reply.
  generations.current.begin()
  assert.equal(generations.current.isCurrent(generation), false)
})

test('the old shape really did throw, so the regression is worth pinning', () => {
  // The bug, reproduced: calling the instance methods on the box itself.
  const answers = useRef(new AnswerCache())
  assert.equal(typeof answers.get, 'undefined')
  assert.throws(() => answers.get('k'), TypeError)
})
