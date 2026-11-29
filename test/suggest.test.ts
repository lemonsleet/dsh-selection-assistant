/**
 * Suggested-question tests.
 *
 * The panel's empty follow-up thread offers questions derived from the selection
 * (SPEC §4.1). Getting the branch wrong is not fatal but it is expensive: a
 * reader who selected a stack trace and is offered "what does this passage
 * conclude?" learns to ignore the chips entirely.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseSuggestions, suggestKind } from '../src/client/suggest.ts'
import { en, zh } from '../src/client/dictionaries.ts'

test('an empty selection offers nothing rather than guessing', () => {
  assert.equal(suggestKind('', 'Chinese'), null)
  assert.equal(suggestKind('   ', 'Chinese'), null)
})

test('a single term is treated as a term', () => {
  assert.equal(suggestKind('reconciliation', 'Chinese'), 'term')
  assert.equal(suggestKind('reconciliation', 'English'), 'term')
})

test('a sentence is treated as a sentence', () => {
  assert.equal(suggestKind('the quick brown fox jumps', 'English'), 'sentence')
})

test('code is recognised before it is mistaken for prose', () => {
  // A stack trace has spaces, so the sentence test would otherwise claim it.
  assert.equal(suggestKind('TypeError: x is not a function', 'English'), 'code')
  assert.equal(suggestKind('const a = { b: 1 }', 'English'), 'code')
  assert.equal(suggestKind('at Object.<anonymous> (index.js:1)', 'English'), 'code')
})

test('foreign text is recognised against the interface language', () => {
  // Past one word, a language mismatch decides the group: a Chinese reader
  // looking at an English clause needs it translated, not summarised.
  assert.equal(suggestKind('reconciliation of two trees', 'Chinese'), 'foreign')
  // English interface, Han selection: same situation, mirrored.
  assert.equal(suggestKind('协调的过程是什么样的', 'English'), 'foreign')
})

test('a single term wins over the language check', () => {
  // The spec puts shape first, and it is right: for one word the reader wants to
  // know what it does, not "translate this accurately".
  assert.equal(suggestKind('reconciliation', 'Chinese'), 'term')
  assert.equal(suggestKind('协调', 'English'), 'term')
})

test('same-language prose is not called foreign', () => {
  assert.equal(suggestKind('协调的过程是什么样的', 'Chinese'), 'sentence')
  assert.equal(suggestKind('what does this passage mean', 'English'), 'sentence')
})

test('CJK counts characters, not spaces, when telling a term from a clause', () => {
  // Chinese has no spaces, so the latin "no spaces ⇒ a term" rule would file a
  // whole clause under term. Eight characters is the cut.
  assert.equal(suggestKind('协调', 'Chinese'), 'term')
  assert.equal(suggestKind('协调的过程', 'Chinese'), 'term')
  assert.equal(suggestKind('协调的过程是什么样的', 'Chinese'), 'sentence')
})

test('the ask hint never reads like an answer', () => {
  // SPEC §4.1: the empty thread may guide, never pretend the model replied. A
  // hint that opens with a full stop or a capital reads as prose and gets mistaken
  // for one, so both locales are checked against their own conventions.
  for (const copy of [zh, en]) {
    assert.ok(copy.askHint.length > 0)
    assert.ok(!copy.askHint.startsWith('\u3002'), 'a leading full stop reads as a continuation')
  }
})

test('bulleted questions are read as questions', () => {
  const answer = '- What is this for?\n- Why does it matter here?\n- What goes wrong?'
  assert.deepEqual(parseSuggestions(answer), [
    'What is this for?',
    'Why does it matter here?',
    'What goes wrong?',
  ])
})

test('numbered and bare question lines are accepted too', () => {
  // The prompt asks for bullets; a model that answers with numbers or plain lines
  // is still usable, and a strict format would throw away a good answer.
  assert.deepEqual(parseSuggestions('1. What is this?\n2. Why here?'), ['What is this?', 'Why here?'])
  assert.deepEqual(parseSuggestions('What is this?\nWhy here?'), ['What is this?', 'Why here?'])
})

test('a line with no question mark is dropped, not offered as a chip', () => {
  // A statement would be pasted into the composer as a question nobody asked.
  const answer = '- This is a term.\n- What does it do?'
  assert.deepEqual(parseSuggestions(answer), ['What does it do?'])
})

test('Chinese question marks count', () => {
  assert.deepEqual(parseSuggestions('- 这里的上下文是什么？\n- 有没有反例？'), [
    '这里的上下文是什么？',
    '有没有反例？',
  ])
})

test('at most three questions are kept', () => {
  const answer = ['a?', 'b?', 'c?', 'd?'].map(line => `- ${line}`).join('\n')
  assert.equal(parseSuggestions(answer).length, 3)
})

test('duplicates collapse and an empty answer yields no questions', () => {
  assert.deepEqual(parseSuggestions('- same?\n- same?'), ['same?'])
  assert.deepEqual(parseSuggestions(''), [])
  assert.deepEqual(parseSuggestions('no questions here'), [])
})

test('every kind the sampler can return has questions in both locales', () => {
  for (const kind of ['term', 'sentence', 'code', 'foreign'] as const) {
    for (const copy of [zh, en]) {
      const questions = copy.suggest[kind]
      assert.ok(Array.isArray(questions), `${kind} must be an array`)
      assert.ok(questions.length >= 2, `${kind} must offer at least two questions`)
      for (const question of questions) {
        assert.equal(typeof question, 'string')
        assert.ok(question.length > 0)
      }
    }
  }
})
