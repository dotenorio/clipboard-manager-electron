'use strict'

const { test } = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { createStore } = require('../lib/store')

function tmpFile () {
  return path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cme-')), 'copied.json')
}

test('store reads a v3 (lowdb) file unchanged', () => {
  const file = tmpFile()
  fs.writeFileSync(file, JSON.stringify({ copied: ['old', 'new'], autoLaunch: false, firstTime: true, copiedQty: 25 }))
  const store = createStore(file, { copied: [], autoLaunch: true, firstTime: false, copiedQty: 10 })
  assert.deepStrictEqual(store.get('copied'), ['old', 'new'])
  assert.strictEqual(store.get('copiedQty'), 25)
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
