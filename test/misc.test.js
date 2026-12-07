'use strict'

const { test } = require('node:test')
const assert = require('node:assert')
const { truncate, menuLabel } = require('../lib/labels')
const { isNewer } = require('../lib/version')
const { highlight } = require('../lib/clipboardHistoryComponent/highlight')

test('labels are truncated and escaped for Windows menus', () => {
  assert.strictEqual(truncate('a\nb'), 'a\\nb')
  assert.strictEqual(truncate('x'.repeat(60)), 'x'.repeat(50) + '...')
  assert.strictEqual(menuLabel('Tom & Jerry', 'win32'), 'Tom && Jerry')
  assert.strictEqual(menuLabel('Tom & Jerry', 'linux'), 'Tom & Jerry')
})

test('version comparison follows semver order', () => {
  assert.strictEqual(isNewer('4.1.0', '4.0.0'), true)
  assert.strictEqual(isNewer('4.0.0', '4.1.0'), false)
  assert.strictEqual(isNewer('4.0.0', '4.0.0'), false)
  assert.strictEqual(isNewer('4.0.0', '4.0.0-beta.1'), true)
  assert.strictEqual(isNewer('4.0.0-beta.2', '4.0.0-beta.1'), true)
  assert.strictEqual(isNewer('4.0.0-beta.10', '4.0.0-beta.9'), true)
  assert.strictEqual(isNewer('10.0.0', '9.9.9'), true)
})

test('highlight marks every occurrence of every word', () => {
  assert.deepStrictEqual(highlight('Hello World', 'wor'), [{ text: 'Hello ' }, { text: 'Wor', match: true }, { text: 'ld' }])
  assert.deepStrictEqual(highlight('abab', 'b'), [{ text: 'a' }, { text: 'b', match: true }, { text: 'a' }, { text: 'b', match: true }])
  assert.deepStrictEqual(highlight('plain', ''), [{ text: 'plain' }])
  assert.deepStrictEqual(highlight('', 'x'), [])
})
