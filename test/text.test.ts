/**
 * Text cleanup tests.
 *
 * Both rules here fix defects that showed up on screen: a translated Chinese
 * sentence ending in `；;`, and a clause separator that ran two definitions
 * together on one line. They are pure string transforms, so the exact output is
 * worth pinning — the difference between "cleaned" and "mangled" is one regex.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { collapseDoubledPunctuation, separateClauses, tidyAnswer } from '../src/client/text.ts'

test('a doubled semicolon collapses to one fullwidth mark', () => {
  // Fullwidth plus halfwidth, the common model artefact in Chinese output.
  assert.equal(collapseDoubledPunctuation('协调；;对齐'), '协调；对齐')
})

test('doubled fullwidth marks collapse too', () => {
  assert.equal(collapseDoubledPunctuation('一；；二'), '一；二')
  assert.equal(collapseDoubledPunctuation('一，，二'), '一，二')
})

test('a halfwidth-only double is left alone, because code uses it', () => {
  // `for (;;)` is a legal empty loop, and this panel is used on code. Only a run
  // that includes a fullwidth mark is the artefact worth removing.
  assert.equal(collapseDoubledPunctuation('a;;b'), 'a;;b')
  assert.equal(collapseDoubledPunctuation('for (;;) {'), 'for (;;) {')
})

test('single punctuation is left exactly as written', () => {
  for (const text of ['协调对齐', 'a; b', 'one, two', 'end.']) {
    assert.equal(collapseDoubledPunctuation(text), text)
  }
})

test('slashes and hyphens are never touched', () => {
  // `and/or`, `e-mail`, and numeric ranges are legitimate doubled-looking text.
  assert.equal(collapseDoubledPunctuation('and/or'), 'and/or')
  assert.equal(collapseDoubledPunctuation('e--mail'), 'e--mail')
})

test('a clause separator becomes a line break', () => {
  assert.equal(separateClauses('协调；对齐'), '协调\n对齐')
  assert.equal(separateClauses('one ; two'), 'one\ntwo')
})

test('a trailing separator is not turned into a dangling empty line', () => {
  assert.equal(separateClauses('协调；'), '协调；')
  assert.equal(separateClauses('coordination;'), 'coordination;')
})

test('existing line breaks survive the split', () => {
  assert.equal(separateClauses('a; b\nc; d'), 'a\nb\nc\nd')
})

test('runs of blank lines are collapsed', () => {
  assert.equal(separateClauses('a;\n\n\n b'), 'a\nb')
})

test('tidyAnswer leaves code punctuation alone when lines are off', () => {
  // The explain and follow-up paths do not want their semicolons rewritten: a
  // code sample with `for (;;)` must still compile if the reader copies it.
  assert.equal(tidyAnswer('for (;;) {', { lines: false }), 'for (;;) {')
  assert.equal(tidyAnswer('for (;;) {'), 'for (;;) {')
})

test('tidyAnswer applies both rules when asked', () => {
  assert.equal(tidyAnswer('协调；;对齐', { lines: true }), '协调\n对齐')
})

test('an empty or non-string answer is empty, not "undefined"', () => {
  assert.equal(tidyAnswer(''), '')
  assert.equal(tidyAnswer(undefined as unknown as string), '')
})
