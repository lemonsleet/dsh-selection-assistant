/**
 * Host-side request validation, prompting, and language sampling tests.
 *
 * These are the boundaries that decide whether a request is cheap to refuse or
 * expensive to send: a validation hole here becomes a model call.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseRequest } from '../src/host/request.ts'
import { buildSystem, buildUser, sliceContext } from '../src/host/prompt.ts'
import { readSettings } from '../src/host/settings.ts'
import { classify } from '../src/host/model.ts'
import { defaultTarget, detectScript, languageOfScript } from '../src/shared/language.ts'

test('a well-formed request is normalized and trimmed', () => {
  const result = parseRequest({
    action: 'translate',
    text: '  dirty  ',
    context: '  a passage  ',
    targetLanguage: 'Chinese',
  })
  assert.equal(result.error, undefined)
  assert.equal(result.request?.text, 'dirty')
  assert.equal(result.request?.context, 'a passage')
  assert.equal(result.request?.targetLanguage, 'Chinese')
})

test('an unknown action is refused', () => {
  assert.equal(parseRequest({ action: 'summarize', text: 'x' }).error !== undefined, true)
})

test('an empty selection is refused', () => {
  assert.equal(parseRequest({ action: 'translate', text: '   ' }).error !== undefined, true)
})

test('ask without a question is refused, but translate is not', () => {
  assert.equal(parseRequest({ action: 'ask', text: 'x', question: '  ' }).error !== undefined, true)
  assert.equal(parseRequest({ action: 'ask', text: 'x', question: 'why?' }).error, undefined)
})

test('text is cut at the protocol bound instead of being forwarded whole', () => {
  const result = parseRequest({ action: 'explain', text: 'a'.repeat(9000) })
  assert.equal(result.request?.text.length, 4000)
})

test('history keeps the last turns, bounded, and drops unusable entries', () => {
  const history = Array.from({ length: 10 }, (_, index) => ({
    question: `q${index}`,
    answer: `a${index}`,
  }))
  const result = parseRequest({
    action: 'ask',
    text: 'x',
    question: 'why?',
    history: [...history, { question: '', answer: 'orphan' }, { question: 'q', answer: '' }],
  })
  assert.equal(result.request?.history.length, 6)
  assert.equal(result.request?.history[0]?.question, 'q4')
  assert.equal(result.request?.history[5]?.question, 'q9')
})

test('a body that is not an object is refused', () => {
  assert.equal(parseRequest(null).error !== undefined, true)
  assert.equal(parseRequest([]).error !== undefined, true)
  assert.equal(parseRequest('text').error !== undefined, true)
})

test('the three modes ask for three different shapes', () => {
  const translate = buildSystem({
    action: 'translate', text: 'x', context: '', question: '', history: [],
    sourceLanguage: 'English', targetLanguage: 'Chinese', answerLanguage: 'Chinese',
  })
  const explain = buildSystem({
    action: 'explain', text: 'x', context: '', question: '', history: [],
    sourceLanguage: '', targetLanguage: '', answerLanguage: 'Chinese',
  })
  const ask = buildSystem({
    action: 'ask', text: 'x', context: '', question: 'why', history: [],
    sourceLanguage: '', targetLanguage: '', answerLanguage: 'Chinese',
  })
  assert.match(translate, /into Chinese/u)
  assert.match(explain, /three bullet/iu)
  assert.match(ask, /Reply in Chinese/u)
  assert.notEqual(translate, explain)
})

test('every mode answers in the reader\'s language, never the selection\'s', () => {
  // The defect this pins: explain said "in the reader's own language" without
  // naming one, so the model resolved it against the *selection* — an English
  // passage got an English explanation for a Chinese reader. The selection's
  // language and the reader's are two different facts.
  const explainEn = buildSystem({
    action: 'explain', text: 'reconciliation', context: '', question: '', history: [],
    sourceLanguage: 'English', targetLanguage: '', answerLanguage: 'Chinese',
  })
  assert.match(explainEn, /Write the whole answer in Chinese/u,
    'an English selection must still be explained in the reader\'s language')
  assert.ok(!/reader's own language/u.test(explainEn),
    'the ambiguous phrase must not come back — it is what the model resolved wrongly')
  assert.match(explainEn, /do not switch to it/u,
    'and the model must be told not to follow the selection\'s language')

  // The same passage for an English reader stays English: the rule is "the
  // reader's language", not "always Chinese".
  const explainZh = buildSystem({
    action: 'explain', text: '协调', context: '', question: '', history: [],
    sourceLanguage: 'Chinese', targetLanguage: '', answerLanguage: 'English',
  })
  assert.match(explainZh, /Write the whole answer in English/u)

  // Follow-ups already named the language; keep them doing so.
  const ask = buildSystem({
    action: 'ask', text: 'x', context: '', question: 'why', history: [],
    sourceLanguage: '', targetLanguage: '', answerLanguage: 'English',
  })
  assert.match(ask, /Reply in English/u)
})

test('the user message carries the context, the selection, and the question', () => {
  const body = buildUser({
    action: 'ask',
    text: 'key',
    context: 'the surrounding paragraph',
    question: 'why does it matter?',
    history: [{ question: 'first?', answer: 'first answer' }],
    sourceLanguage: '',
    targetLanguage: '',
    answerLanguage: '',
  })
  assert.match(body, /the surrounding paragraph/u)
  assert.match(body, /key/u)
  assert.match(body, /first\?/u)
  assert.match(body, /why does it matter\?/u)
})

test('surrounding text is cut on both sides of the selection', () => {
  const block = `${'before '.repeat(200)}TARGET${' after'.repeat(200)}`
  const start = block.indexOf('TARGET')
  const context = sliceContext(block, start, start + 6, 200)
  assert.ok(context.length <= 200)
  assert.match(context, /before/u)
  assert.match(context, /after/u)
  assert.doesNotMatch(context, /TARGET/u)
})

test('surrounding text refuses nonsense offsets rather than throwing', () => {
  assert.equal(sliceContext('abc', Number.NaN, 2, 100), '')
  assert.equal(sliceContext('', 0, 1, 100), '')
  assert.equal(sliceContext('abc', 1, 2, 0), '')
})

test('settings supply defaults and refuse a non-positive ceiling', () => {
  const defaults = readSettings(undefined)
  // Generous, because a reasoning turn is billed against the same ceiling as the
  // visible answer: at 1200 a high-effort model could think through the whole
  // budget and emit nothing.
  assert.equal(defaults.maxTokens, 4096)
  assert.equal(defaults.enabled, true)
  assert.equal(defaults.contextChars, 1200)
  assert.equal(readSettings({ maxTokens: 0 }).maxTokens, 4096)
  assert.equal(readSettings({ maxTokens: -5 }).maxTokens, 4096)
  assert.equal(readSettings({ enabled: false }).enabled, false)
  assert.equal(readSettings({ provider: '  ', model: 'x' }).provider, undefined)
})

test('failures are sorted into the codes the panel has copy for', () => {
  assert.equal(classify({ code: 'E_AUTH' }), 'E_AUTH')
  assert.equal(classify(new Error('429 too many requests')), 'E_RATE_LIMIT')
  assert.equal(classify(new Error('invalid api key')), 'E_AUTH')
  assert.equal(classify(new Error('request timed out')), 'E_TIMEOUT')
  assert.equal(classify(new Error('something odd')), 'E_INTERNAL')
  const aborted = new AbortController()
  aborted.abort()
  assert.equal(classify(new Error('x'), aborted.signal), 'E_TIMEOUT')
})

test('script sampling separates the writing systems the panel cares about', () => {
  assert.equal(detectScript('协调的过程'), 'Han')
  assert.equal(detectScript('こんにちは'), 'Kana')
  assert.equal(detectScript('안녕하세요'), 'Hangul')
  assert.equal(detectScript('hello world'), 'Latin')
  assert.equal(detectScript('12345 !!!'), 'Unknown')
})

test('japanese is never mistaken for chinese', () => {
  // A Japanese sentence mixes kana with Han; the kana is what settles it.
  assert.equal(detectScript('日本語のテキストです'), 'Kana')
})

test('the translation target avoids the source language', () => {
  assert.equal(defaultTarget('English', 'Chinese'), 'Chinese')
  assert.equal(defaultTarget('Chinese', 'Chinese'), 'English')
  assert.equal(defaultTarget('Han', 'English'), 'English')
  assert.equal(defaultTarget('Unknown', 'Chinese'), 'Chinese')
  assert.equal(languageOfScript('Han'), 'Chinese')
  assert.equal(languageOfScript('Unknown'), '')
})
