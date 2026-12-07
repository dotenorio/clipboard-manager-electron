'use strict'

const { test } = require('node:test')
const assert = require('node:assert')
const { DatabaseSync } = require('node:sqlite')
const { createHistory } = require('../lib/history')

function setup (settings = { copiedQty: 10 }) {
  const db = new DatabaseSync(':memory:')
  const store = { get: (k) => settings[k], set: (k, v) => { settings[k] = v } }
  return { history: createHistory({ db, settings: store }), settings, db }
}

test('add puts newest first and de-duplicates', () => {
  const { history } = setup()
  history.add('a')
  history.add('b')
  history.add('a')
  assert.deepStrictEqual(history.list(), ['a', 'b'])
  assert.strictEqual(history.count(), 2)
  assert.strictEqual(history.at(0), 'a')
  assert.strictEqual(history.at(1), 'b')
  assert.strictEqual(history.at(2), undefined)
})

test('add ignores empty text and an unchanged top item', () => {
  const { history } = setup()
  assert.strictEqual(history.add(''), false)
  assert.strictEqual(history.add('a'), true)
  assert.strictEqual(history.add('a'), false)
})

test('list supports paging', () => {
  const { history } = setup({ copiedQty: 0 })
  for (let i = 0; i < 50; i++) history.add(`clip ${i}`)
  assert.deepStrictEqual(history.list(3), ['clip 49', 'clip 48', 'clip 47'])
  assert.deepStrictEqual(history.list(2, 10), ['clip 39', 'clip 38'])
})

test('history is capped at the limit, dropping the oldest', () => {
  const { history } = setup()
  for (let i = 0; i < 15; i++) history.add(`clip ${i}`)
  assert.strictEqual(history.count(), 10)
  assert.strictEqual(history.at(0), 'clip 14')
  assert.strictEqual(history.at(9), 'clip 5')
})

test('limit 0 keeps everything; lowering it trims', () => {
  const { history, settings } = setup({ copiedQty: 0 })
  for (let i = 0; i < 2000; i++) history.add(`clip ${i}`)
  assert.strictEqual(history.count(), 2000)
  history.setLimit(100)
  assert.strictEqual(settings.copiedQty, 100)
  assert.strictEqual(history.count(), 100)
  assert.strictEqual(history.at(99), 'clip 1900')
})

test('a missing limit falls back to the default', () => {
  const { history } = setup({})
  assert.strictEqual(history.limit(), 1000)
})

test('clear empties the history', () => {
  const { history } = setup()
  history.add('a')
  history.clear()
  assert.deepStrictEqual(history.list(), [])
})

test('search matches every word, ignoring case (accents included) and order', () => {
  const { history } = setup()
  for (const clip of ['Hello World', 'git push origin', 'hello there', 'world peace', 'REUNIÃO às 15h']) history.add(clip)
  const texts = (query) => history.search(query).items.map(i => i.text)
  assert.deepStrictEqual(texts('HELLO'), ['hello there', 'Hello World'])
  assert.deepStrictEqual(texts('world hello'), ['Hello World'])
  assert.deepStrictEqual(texts('reunião'), ['REUNIÃO às 15h'])
  assert.deepStrictEqual(texts('nope'), [])
  assert.strictEqual(history.search('').items.length, 5)
})

test('search caps results, counts all matches and tells shortcut positions', () => {
  const { history } = setup({ copiedQty: 0 })
  for (let i = 0; i < 30; i++) history.add(`item ${i}`)
  const result = history.search('item', 5)
  assert.strictEqual(result.items.length, 5)
  assert.strictEqual(result.matched, 30)
  assert.deepStrictEqual(result.items.map(i => i.position), [0, 1, 2, 3, 4])
  const old = history.search('item 3', 50).items.find(i => i.text === 'item 3')
  assert.strictEqual(old.position, null)
})

test('search terms are data, not SQL', () => {
  const { history } = setup()
  history.add("it's 100% _real_")
  assert.strictEqual(history.search("') OR 1=1 --").items.length, 0)
  assert.strictEqual(history.search('100%').items.length, 1)
  assert.strictEqual(history.search("it's").items.length, 1)
})

test('importOldestFirst brings in the v3/v4.0 JSON layout', () => {
  const { history } = setup({ copiedQty: 25 })
  history.importOldestFirst(['oldest', 'middle', 'newest', '', 42])
  assert.deepStrictEqual(history.list(), ['newest', 'middle', 'oldest'])
})

test('a large history stays fast', () => {
  const { history } = setup({ copiedQty: 0 })
  const words = ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'reunião', 'deploy', 'server']
  const clips = []
  for (let i = 0; i < 50000; i++) clips.push(`${words[i % 8]} ${words[(i * 7) % 8]} entry number ${i} `.repeat(3))
  history.importOldestFirst(clips)
  assert.strictEqual(history.count(), 50000)

  let started = performance.now()
  history.add('one more clip')
  const addMs = performance.now() - started

  started = performance.now()
  const result = history.search('Reunião DELTA', 200)
  const searchMs = performance.now() - started

  assert.ok(result.matched > 0)
  assert.ok(addMs < 50, `add took ${addMs.toFixed(1)} ms`)
  assert.ok(searchMs < 1000, `search took ${searchMs.toFixed(1)} ms`)
  console.log(`50,000 clips: add ${addMs.toFixed(1)} ms, search ${searchMs.toFixed(1)} ms`)
})
