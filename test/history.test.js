'use strict'

const { test } = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { createStore } = require('../lib/store')
const { createHistory } = require('../lib/history')
const { truncate, menuLabel } = require('../lib/labels')

function tmpFile () {
  return path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cme-')), 'copied.json')
}

function memoryStore (data = {}) {
  return { get: (k) => data[k], set: (k, v) => { data[k] = v } }
}

test('add puts newest first and de-duplicates', () => {
  const history = createHistory(memoryStore({ copiedQty: 10 }))
  history.add('a')
  history.add('b')
  history.add('a')
  assert.deepStrictEqual(history.list(), ['a', 'b'])
})

test('add ignores empty text and an unchanged top item', () => {
  const history = createHistory(memoryStore({ copiedQty: 10 }))
  assert.strictEqual(history.add(''), false)
  assert.strictEqual(history.add('a'), true)
  assert.strictEqual(history.add('a'), false)
})

test('history is capped at the limit, dropping the oldest', () => {
  const history = createHistory(memoryStore({ copiedQty: 10 }))
  for (let i = 0; i < 15; i++) history.add(`clip ${i}`)
  assert.strictEqual(history.list().length, 10)
  assert.strictEqual(history.list()[0], 'clip 14')
  history.setLimit(25)
  history.add('x')
  assert.strictEqual(history.list().length, 11)
})

test('lowering the limit trims the stored history', () => {
  const store = memoryStore({ copiedQty: 25 })
  const history = createHistory(store)
  for (let i = 0; i < 20; i++) history.add(`clip ${i}`)
  history.setLimit(10)
  assert.strictEqual(store.get('copied').length, 10)
  assert.strictEqual(history.list()[9], 'clip 10')
})

test('clear empties the history', () => {
  const history = createHistory(memoryStore({ copiedQty: 10, copied: ['a'] }))
  history.clear()
  assert.deepStrictEqual(history.list(), [])
})

test('store reads a v3 (lowdb) file unchanged', () => {
  const file = tmpFile()
  fs.writeFileSync(file, JSON.stringify({ copied: ['old', 'new'], autoLaunch: false, firstTime: true, copiedQty: 25 }))
  const store = createStore(file, { copied: [], autoLaunch: true, firstTime: false, copiedQty: 10 })
  const history = createHistory(store)
  assert.deepStrictEqual(history.list(), ['new', 'old'])
  assert.strictEqual(history.limit(), 25)
  assert.strictEqual(store.get('autoLaunch'), false)
})

test('store persists writes and survives a corrupt file', () => {
  const file = tmpFile()
  fs.writeFileSync(file, '{not json')
  const store = createStore(file, { copied: [] })
  store.set('copied', ['a'])
  assert.deepStrictEqual(createStore(file).get('copied'), ['a'])
  assert.ok(fs.readdirSync(path.dirname(file)).some(f => f.includes('.corrupt-')))
})

test('labels are truncated and escaped for Windows menus', () => {
  assert.strictEqual(truncate('a\nb'), 'a\\nb')
  assert.strictEqual(truncate('x'.repeat(60)), 'x'.repeat(50) + '...')
  assert.strictEqual(menuLabel('Tom & Jerry', 'win32'), 'Tom && Jerry')
  assert.strictEqual(menuLabel('Tom & Jerry', 'linux'), 'Tom & Jerry')
})

test('search matches every word, ignoring case and order', () => {
  const { filterClips } = require('../lib/clipboardHistoryComponent/filter')
  const clips = ['Hello World', 'git push origin', 'hello there', 'world peace']
  assert.deepStrictEqual(filterClips(clips, ''), clips)
  assert.deepStrictEqual(filterClips(clips, '  '), clips)
  assert.deepStrictEqual(filterClips(clips, 'HELLO'), ['Hello World', 'hello there'])
  assert.deepStrictEqual(filterClips(clips, 'world hello'), ['Hello World'])
  assert.deepStrictEqual(filterClips(clips, 'nope'), [])
})

test('version comparison follows semver order', () => {
  const { isNewer } = require('../lib/version')
  assert.strictEqual(isNewer('4.1.0', '4.0.0'), true)
  assert.strictEqual(isNewer('4.0.0', '4.1.0'), false)
  assert.strictEqual(isNewer('4.0.0', '4.0.0'), false)
  assert.strictEqual(isNewer('4.0.0', '4.0.0-beta.1'), true)
  assert.strictEqual(isNewer('4.0.0-beta.2', '4.0.0-beta.1'), true)
  assert.strictEqual(isNewer('4.0.0-beta.10', '4.0.0-beta.9'), true)
  assert.strictEqual(isNewer('10.0.0', '9.9.9'), true)
})

test('highlight marks every occurrence of every word', () => {
  const { highlight } = require('../lib/clipboardHistoryComponent/filter')
  assert.deepStrictEqual(highlight('Hello World', 'wor'), [{ text: 'Hello ' }, { text: 'Wor', match: true }, { text: 'ld' }])
  assert.deepStrictEqual(highlight('abab', 'b'), [{ text: 'a' }, { text: 'b', match: true }, { text: 'a' }, { text: 'b', match: true }])
  assert.deepStrictEqual(highlight('plain', ''), [{ text: 'plain' }])
  assert.deepStrictEqual(highlight('', 'x'), [])
})
