/**
 * Wiring tests for the panel's request trigger.
 *
 * Two defects have lived here, so both directions are pinned:
 *
 *  - the panel once opened in `loading` with nothing that ever asked the Host, so
 *    the skeleton stayed on screen forever;
 *  - it then asked on *every* selection, which spends a token for every time the
 *    reader drags across a word they only meant to copy.
 *
 * The rule now is: a selection opens `idle`, and exactly one gesture leaves it.
 * These tests hold the reducer to that rule and check the shipped bundle really
 * carries the button that does it.
 */
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { initialState, reduce } from '../src/client/machine.ts'
import { answerLanguageOf, copyOf } from '../src/client/index.ts'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))

const ANCHOR = {
  left: 100, top: 200, maxHeight: 540, origin: '50% 0%', flipped: false, clipped: false,
}
const BOUNDS = { left: 100, top: 200, right: 300, bottom: 216, width: 200, height: 16 }
const RECTS = [BOUNDS]

const select = (text: string) => ({ type: 'select' as const, text, anchor: ANCHOR, bounds: BOUNDS, rects: RECTS })

test('a selection lands in the bubble: nothing is spent until the reader picks', () => {
  const state = reduce(initialState(), select('dirty'))
  assert.equal(state.phase, 'bubble')
  assert.equal(state.streaming, false, 'a bubble is not streaming anything')
  assert.equal(state.answer, '')
})

test('picking an action is what leaves the bubble', () => {
  const bubble = reduce(initialState(), select('dirty'))
  const running = reduce(bubble, { type: 'open', mode: 'translate' })
  assert.equal(running.phase, 'loading')
  assert.equal(running.streaming, true)
  assert.equal(running.mode, 'translate', 'the click names the mode, so nothing is guessed')
})

test('switching to an unanswered tab starts that tab\'s work', () => {
  // The tab the reader just opened has no answer, so it must ask for one. It used
  // to land on `idle`, which rendered an empty body with nothing but the source
  // line and never requested anything — the reader saw a blank tab.
  const state = reduce(reduce(initialState(), select('dirty')), { type: 'mode', mode: 'explain' })
  assert.equal(state.phase, 'loading')
  assert.equal(state.streaming, true)
})

test('switching back to an answered tab reuses it instead of re-asking', () => {
  // The other half of the same rule: a tab with a result is restored from the
  // cache, so toggling tabs never pays twice.
  let state = reduce(reduce(initialState(), select('dirty')), { type: 'open', mode: 'translate' })
  state = reduce(state, { type: 'delta', text: 'done' })
  state = reduce(state, { type: 'done' })
  state = reduce(state, { type: 'mode', mode: 'explain' })
  state = reduce(state, { type: 'mode', mode: 'translate' })
  assert.equal(state.phase, 'ready')
  assert.equal(state.answer, 'done')
  assert.equal(state.streaming, false)
})

test('the ask tab never requests on its own: it has no question yet', () => {
  const state = reduce(reduce(initialState(), select('dirty')), { type: 'mode', mode: 'ask' })
  assert.equal(state.phase, 'idle')
  assert.equal(state.question, '')
})

test('a failed panel can be re-requested: retry returns it to loading', () => {
  const failed = reduce(
    reduce(reduce(initialState(), select('dirty')), { type: 'loading' }),
    { type: 'fail', message: 'failed', code: 'E_INTERNAL' },
  )
  assert.equal(failed.phase, 'failed')
  const retried = reduce(failed, { type: 'loading' })
  assert.equal(retried.phase, 'loading')
  assert.equal(retried.failure, '')
  // The source line survives, so the retry is visibly the same job.
  assert.equal(retried.source, 'dirty')
})

test('suggestions are held apart from answers', () => {
  // The stale-explanation defect: questions for the empty thread must never land
  // in the ask tab's answer cache.
  let state = reduce(initialState(), select('dirty'))
  state = reduce(state, { type: 'mode', mode: 'ask' })
  state = reduce(state, { type: 'suggested', questions: ['why?', 'how?'] })
  assert.deepEqual(state.suggestions, ['why?', 'how?'])
  assert.equal(state.answer, '', 'a suggestion is not an answer')
  assert.deepEqual(state.results, {}, 'and it must not enter the mode cache')
})

test('a failed suggestion request falls back to no chips rather than an error', () => {
  const state = reduce(
    reduce(reduce(initialState(), select('dirty')), { type: 'mode', mode: 'ask' }),
    { type: 'suggest-failed' },
  )
  assert.deepEqual(state.suggestions, [])
  assert.equal(state.suggesting, false)
})

test('a new selection drops the previous passage\'s suggestions', () => {
  let state = reduce(initialState(), select('dirty'))
  state = reduce(state, { type: 'mode', mode: 'ask' })
  state = reduce(state, { type: 'suggested', questions: ['about dirty'] })
  state = reduce(state, select('another passage'))
  assert.equal(state.suggestions, null, 'questions about a different passage would mislead')
})

test('the shipped bundle carries the suggest request and no redundant start button', async () => {
  const source = await readFile(join(ROOT, 'client.js'), 'utf8')
  // The extra "translate this" button inside the panel is gone: the panel is never
  // shown without a mode already chosen, so it was a second click for a decision
  // the bubble had already made.
  assert.ok(!source.includes('sa-start'), 'the redundant start button must be gone')
  assert.ok(!source.includes('sa-idle'), 'and its container with it')
  assert.ok(source.includes('suggest'), 'the suggestion request must exist')
  assert.ok(source.includes('/api/selection-assistant/run'), 'every request shares the route')
})

test('the shipped bundle does not request merely from entering loading on open', async () => {
  const source = await readFile(join(ROOT, 'client.js'), 'utf8')
  // The old effect keyed on `loading` alone; that is what made every selection
  // spend a token. The suggestion effect is keyed on the ask tab instead.
  assert.ok(
    !source.includes('if (state.phase !== "loading") return;') ||
    source.includes('requested.current.modes.has'),
    'a bare loading watch would reintroduce auto-requesting',
  )
})

test('the readiness check cannot replace the bubble or an answer', async () => {
  const index = await readFile(join(ROOT, 'src', 'client', 'index.ts'), 'utf8')
  const start = index.indexOf('readHealth(scope.signal)')
  assert.ok(start > 0, 'the readiness check must be wired in')
  // Everything before the call is the guard that decides whether it may report.
  const guard = index.slice(index.lastIndexOf('useEffect(() => {', start), start)
  assert.match(guard, /showsPanel\(state\)/u,
    'the check must not run in the bubble phase: a selection is never a failure card')
  assert.match(guard, /state\.phase !== 'loading'/u,
    'and must not run once an answer has arrived')
  // The reply is discarded unless the panel is still waiting for the same passage,
  // so a slow GET cannot overwrite a stream that started meanwhile.
  const after = index.slice(start, start + 1200)
  assert.match(after, /now\.phase !== 'loading'/u, 'the reply must re-check the phase')
  assert.match(after, /now\.source !== source/u, 'and the passage')
})

test('streaming deltas track painted text locally, not React state', async () => {
  // The old callback read `stateRef.current.answer` to compute the next slice.
  // React batches dispatches, so rapid deltas in one tick all saw the same stale
  // answer and each dispatched an overlapping fragment — the text was duplicated
  // and the NOTE marker landed in the translation. A local accumulator cannot be
  // stale, so each delta is dispatched exactly once.
  const index = await readFile(join(ROOT, 'src', 'client', 'index.ts'), 'utf8')
  assert.match(index, /let painted = ''/u)
  assert.match(index, /accumulated\.slice\(painted\.length\)/u)
  assert.match(index, /painted = accumulated/u)
  assert.ok(!/stateRef\.current\.answer[\s\S]{0,120}accumulated\.slice/u.test(index),
    'the delta offset must not come from React state')
})

test('the ask thread renders history, the in-flight question, and the live answer', async () => {
  // A completed follow-up moves its text into `history` and clears `answer`.
  // Testing only `answer !== ''` hid the whole thread after a successful send,
  // and hid streaming text at the start of a new one. `pending` is the third
  // case: the question the reader just sent, which must show before any token.
  const panel = await readFile(join(ROOT, 'src', 'client', 'panel.ts'), 'utf8')
  assert.match(
    panel,
    /state\.history\.length > 0 \|\| state\.pending !== '' \|\| state\.answer !== '' \|\| busy/u,
    'the ask thread must render with history, an in-flight question, or a live answer',
  )
  assert.match(panel, /sa-a/u, 'answers use the ask-thread style, not the translation style')
  // Streaming auto-scrolls to the newest token.
  assert.match(panel, /node\.scrollTop = node\.scrollHeight/u)
})

test('the model\'s reasoning is never rendered', async () => {
  // D-013: the panel shows a streaming indicator, not the deliberation. Keeping
  // this as a source assertion is deliberate — a well-meaning "show the thinking
  // so the wait feels shorter" change is exactly the regression to catch.
  const panel = await readFile(join(ROOT, 'src', 'client', 'panel.ts'), 'utf8')
  assert.ok(!/sa-thinking/u.test(panel), 'the thinking block must be gone from the panel')
  assert.ok(!/state\.reasoning/u.test(panel), 'and reasoning must not reach the render at all')
  assert.match(panel, /sa-live/u, 'the live indicator replaces it')

  const css = await readFile(join(ROOT, 'src', 'client', 'styles.css'), 'utf8')
  assert.ok(!/\.sa-thinking/u.test(css), 'the thinking styles must be gone too')
  assert.match(css, /prefers-reduced-motion[\s\S]{0,400}\.sa-live-dots/u,
    'the new indicator must respect reduced motion like every other animation')
})

test('spacing stays on the scale, with the bubble strip as the one exception', async () => {
  // The scale is in AGENTS §2.3 and SPEC §2.2. Nineteen values had drifted off it
  // over several rounds, each one invisible on its own and collectively the reason
  // the panel's rhythm read as slightly arbitrary. A test is the only thing that
  // stops that drift from coming back, because no screenshot shows a 9px gap.
  const css = await readFile(join(ROOT, 'src', 'client', 'styles.css'), 'utf8')
  const SCALE = new Set([0, 2, 4, 6, 8, 10, 12, 14, 16, 24, 32])
  const SPACING = /^\s*(gap|row-gap|column-gap|margin|margin-top|margin-right|margin-bottom|margin-left|padding|padding-top|padding-right|padding-bottom|padding-left)\s*:\s*([^;]*);/u

  const offenders: string[] = []
  let selector = ''
  const lines = css.split('\n')
  for (const [index, line] of lines.entries()) {
    // Only a rule-opening line names a selector. The comment block above
    // `.sa-bubble` mentions no selector, so matching on any line containing `{`
    // would leave `selector` stale and the exception would never apply.
    const block = /^\s*([.#][\w.:#[\]()=, >+~-]*?)\s*\{\s*$/u.exec(line)
    if (block !== null) selector = block[1].trim()
    const declaration = SPACING.exec(line)
    if (declaration === null) continue
    // The bubble strip is measured to place itself, so its numbers are inputs to
    // `placeBubble`, not decoration (AGENTS §2.3 records the exception).
    if (selector === '.sa-bubble') continue
    for (const match of declaration[2].matchAll(/(-?\d+(?:\.\d+)?)px/gu)) {
      const px = Number(match[1])
      if (!SCALE.has(px)) offenders.push(`L${index + 1} ${selector} ${declaration[1]}: ${declaration[2].trim()}`)
    }
  }
  assert.deepEqual(offenders, [], 'every spacing value must come from the scale')
})

test('a cached follow-up is archived like a live one', async () => {
  // A cache hit used to dispatch only `delta`+`done`. For a follow-up that left
  // the question stranded in `pending`: it stayed in the thread after being
  // answered, and the next answer was drawn under a finished turn. The turn has
  // to be archived on the cache path too.
  const index = await readFile(join(ROOT, 'src', 'client', 'index.ts'), 'utf8')
  const cacheHit = index.slice(index.indexOf('if (cached !== undefined)'))
  const branch = cacheHit.slice(0, 700)
  assert.match(branch, /if \(isFollowUp\) dispatch\(\{ type: 'pushed'/u,
    'a cached follow-up must archive its turn')
  assert.match(branch, /answer: cached/u, 'using the cached text as the answer')
})

test('every path that sends a follow-up puts the question in the thread first', async () => {
  // Three ways to ask: the send button, a suggestion capsule, and retry after a
  // failure. All three must dispatch `asking` — retry was missed, so it showed a
  // bare skeleton while re-asking and the reader could not confirm what was sent.
  const index = await readFile(join(ROOT, 'src', 'client', 'index.ts'), 'utf8')
  const asking = [...index.matchAll(/dispatch\(\{ type: 'asking', question/g)].length
  assert.ok(asking >= 3, `expected send, suggest and retry to dispatch asking, found ${asking}`)
  assert.ok(!/dispatch\(\{ type: 'question', text: question \}\)/u.test(index),
    'a suggestion must enter the thread, not just fill the draft')
})

test('the answer language follows the interface locale', () => {
  // One helper decides it, so the request and the panel's metadata line cannot
  // disagree about which language the answer is in.
  assert.equal(answerLanguageOf('zh'), 'Chinese')
  assert.equal(answerLanguageOf('zh-CN'), 'Chinese', 'a regional tag keeps its base language')
  assert.equal(answerLanguageOf('zh-Hant'), 'Chinese')
  assert.equal(answerLanguageOf('en'), 'English')
  assert.equal(answerLanguageOf('en-GB'), 'English')
  // An unknown tag falls back the same way the dictionary does, so the copy and
  // the answer can never be in different languages.
  assert.equal(answerLanguageOf('fr'), 'English')
  assert.equal(copyOf('fr'), copyOf('en'))
})

test('the cache and generation refs are dereferenced, not used as instances', async () => {
  // `useRef` returns a box. Calling `answers.get(...)` on the box instead of on
  // `answers.current` throws `answers.get is not a function` on the *first*
  // request of every selection — which surfaced as "the model was unreachable"
  // for a day, because the throw happened inside the try block that reports
  // failures. The reducer tests could not see it: the bug is in the wiring, not
  // the state.
  const index = await readFile(join(ROOT, 'src', 'client', 'index.ts'), 'utf8')
  for (const ref of ['answers', 'generations']) {
    const bare = new RegExp(`\\b${ref}\\.(get|set|value|isCurrent|begin|cancel)\\b`, 'u')
    assert.ok(!bare.test(index),
      `${ref} must be used through .current, not called on the ref object itself`)
  }
  assert.match(index, /answers\.current\.get\(/u)
  assert.match(index, /answers\.current\.set\(/u)
  assert.match(index, /generations\.current\.value/u)
  assert.match(index, /generations\.current\.isCurrent\(/u)
})

test('the failure card shows the Host\'s reason, not just the heading', async () => {
  const api = await readFile(join(ROOT, 'src', 'client', 'api.ts'), 'utf8')
  // Dropping the reason for a code with copy is what made every failure read
  // "the model was unreachable", whatever actually went wrong.
  assert.match(api, /reason === '' \? base : `\$\{base\}\\n\$\{reason\}`/u,
    'a known code must still carry the Host\'s reason')
  const panel = await readFile(join(ROOT, 'src', 'client', 'panel.ts'), 'utf8')
  assert.match(panel, /sa-error-reason/u, 'and the card must render it')
  assert.match(panel, /failedDetail/u, 'under a label that says what it is')
})

test('requests go through the shell transport, not a bare fetch', async () => {
  // The desktop renderer is served from `dsh-app://app`, and its scheme handler
  // forwards `/api/*` to the Host with the cookie injected. The request must stay
  // on that origin; the shell's own transport is preferred when it exposes one.
  const api = await readFile(join(ROOT, 'src', 'client', 'api.ts'), 'utf8')
  assert.match(api, /__DSH_TRANSPORT__/u, 'the transport must be read from the page')
  assert.match(api, /transport\.fetch\(/u, 'and preferred over the global fetch')
  // Every request funnels through the one helper, so no call site can bypass it.
  assert.ok(!/await fetch\(RUN_ROUTE/u.test(api), 'the run request must not call fetch directly')
  assert.ok(!/await fetch\(HEALTH_ROUTE/u.test(api), 'nor may the readiness check')
  const bundle = await readFile(join(ROOT, 'client.js'), 'utf8')
  assert.ok(bundle.includes('__DSH_TRANSPORT__'), 'the shipped bundle must carry it')
})

test('the request is never moved onto the Host HTTP origin', async () => {
  // `streamBaseUrl` is the Host's HTTP origin and exists for the WebSocket
  // carrier. Absolutizing a fetch against it turns a `dsh-app://app` page into a
  // cross-origin request to `http://127.0.0.1:*`, which the browser refuses with
  // "Failed to fetch" before any request is sent. That regression cost a round
  // trip, so the rule is pinned: stay on the document's own origin.
  const api = await readFile(join(ROOT, 'src', 'client', 'api.ts'), 'utf8')
  // Strip comments first: the file *mentions* `streamBaseUrl` at length to explain
  // why it must not be used, and that explanation is worth keeping.
  const code = api
    .replace(/\/\*[\s\S]*?\*\//gu, '')
    .replace(/^\s*\/\/.*$/gmu, '')
  assert.ok(!/streamBaseUrl/u.test(code),
    'streamBaseUrl must not appear in the request code at all')
  assert.ok(!/new URL\([^)]*route/u.test(code),
    'the route must not be absolutized against another origin')
  // The relative reference is what the shell forwards.
  assert.match(code, /route\.replace\(\/\^\\\/\+\/u, ''\)/u,
    'the route is sent relative, resolved against document.baseURI')
})
