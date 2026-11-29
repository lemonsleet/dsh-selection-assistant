/**
 * Translation-splitting tests.
 *
 * The marker that separates a translation from its context note arrives inside a
 * token stream, so it can be cut in half between two deltas. Rendering the raw
 * accumulator would flash `<<<` into the panel; these cases pin what the reader
 * actually sees at each stage.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { splitTranslation } from '../src/client/translate.ts'
import { NOTE_MARKER } from '../src/shared/protocol.ts'

test('an empty answer splits into nothing', () => {
  assert.deepEqual(splitTranslation(''), { text: '', note: '', separated: false })
})

test('a translation with no marker keeps the whole text', () => {
  const parts = splitTranslation('coordination')
  assert.equal(parts.text, 'coordination')
  assert.equal(parts.note, '')
  assert.equal(parts.separated, false)
})

test('the marker separates translation from note', () => {
  const parts = splitTranslation(`协调（reconciliation）\n${NOTE_MARKER}术语，指把新旧两棵树对齐。`)
  assert.equal(parts.text, '协调（reconciliation）')
  assert.equal(parts.note, '术语，指把新旧两棵树对齐。')
  assert.equal(parts.separated, true)
})

test('a marker with an empty note still separates', () => {
  // The prompt allows "nothing worth adding": the note line is then empty, and
  // the translation must not carry the marker into the panel.
  const parts = splitTranslation(`coordination\n${NOTE_MARKER}`)
  assert.equal(parts.text, 'coordination')
  assert.equal(parts.note, '')
  assert.equal(parts.separated, true)
})

test('a partial marker at the end of a delta is hidden, not painted', () => {
  // Streaming stops mid-marker: the reader must see only the translation so far.
  for (const cut of [1, 2, 3, NOTE_MARKER.length - 1]) {
    const parts = splitTranslation(`coordination${NOTE_MARKER.slice(0, cut)}`)
    assert.equal(parts.text, 'coordination', `cut ${cut} leaked the marker fragment`)
    assert.equal(parts.note, '')
    assert.equal(parts.separated, false)
  }
})

test('a translation that legitimately ends in a bracket keeps it', () => {
  // Only a genuine prefix of the marker is held back; "coordination (" is not one.
  const parts = splitTranslation('coordination (')
  assert.equal(parts.text, 'coordination (')
})

test('the note keeps its internal newlines out of the translation', () => {
  const parts = splitTranslation(`line one\nline two\n${NOTE_MARKER}\nnote here`)
  assert.equal(parts.text, 'line one\nline two')
  assert.equal(parts.note, 'note here')
})

test('a spaced marker still splits, never painting the protocol token', () => {
  // The model writes `<<< NOTE >>>` on its own line as often as the exact token.
  // A literal `indexOf` missed it and left the marker visible in the translation.
  const parts = splitTranslation('协调（reconciliation）\n<<< NOTE >>>\n术语，指把新旧两棵树对齐。')
  assert.equal(parts.text, '协调（reconciliation）')
  assert.equal(parts.note, '术语，指把新旧两棵树对齐。')
  assert.equal(parts.separated, true)
})

test('a marker repeated by the model leaves no residue in either part', () => {
  const parts = splitTranslation(`答案\n${NOTE_MARKER}\n说明\n${NOTE_MARKER}\n多余`)
  assert.ok(!parts.text.includes('NOTE'))
  assert.ok(!parts.note.includes('NOTE'))
  assert.equal(parts.text, '答案')
  assert.equal(parts.note, '说明\n\n多余')
})
