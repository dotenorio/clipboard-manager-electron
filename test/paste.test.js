'use strict'

const { test } = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { createPaster, WSH_SCRIPT } = require('../lib/paste')

/** A fake command runner: `works` lists the commands that succeed. */
function fakeRun (works) {
  const calls = []
  const run = async (file, args) => {
    calls.push([file, ...args].join(' '))
    if (!works.includes(file)) throw new Error(`${file}: not found`)
  }
  return { run, calls }
}

const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cme-paste-'))

test('Windows uses Windows Script Host and writes its script once', async () => {
  const dir = tmpDir()
  const { run, calls } = fakeRun(['cscript'])
  const paste = createPaster({ platform: 'win32', run, scriptDir: dir })
  assert.strictEqual(await paste(), 'cscript')
  assert.strictEqual(await paste(), 'cscript')
  assert.strictEqual(calls.length, 2)
  assert.match(calls[0], /^cscript \/\/nologo \/\/E:JScript .*paste\.js$/)
  assert.strictEqual(fs.readFileSync(path.join(dir, 'paste.js'), 'utf8'), WSH_SCRIPT)
})

test('Windows falls back to PowerShell when Script Host is blocked', async () => {
  const { run, calls } = fakeRun(['powershell'])
  const paste = createPaster({ platform: 'win32', run, scriptDir: tmpDir() })
  assert.strictEqual(await paste(), 'powershell')
  assert.deepStrictEqual(calls.map(c => c.split(' ')[0]), ['cscript', 'powershell'])
  assert.match(calls[1], /SendWait\('\^v'\)/)
})

test('macOS needs the Accessibility permission', async () => {
  const { run, calls } = fakeRun(['osascript'])
  assert.strictEqual(await createPaster({ platform: 'darwin', run, isTrusted: () => false })(), null)
  assert.strictEqual(calls.length, 0)
  assert.strictEqual(await createPaster({ platform: 'darwin', run, isTrusted: () => true })(), 'osascript')
  assert.match(calls[0], /keystroke "v" using command down/)
})

test('Linux uses xdotool on X11 and wtype on Wayland', async () => {
  let fake = fakeRun(['xdotool', 'wtype'])
  assert.strictEqual(await createPaster({ platform: 'linux', env: {}, run: fake.run })(), 'xdotool')
  assert.strictEqual(fake.calls[0], 'xdotool key --clearmodifiers ctrl+v')

  fake = fakeRun(['xdotool', 'wtype'])
  assert.strictEqual(await createPaster({ platform: 'linux', env: { WAYLAND_DISPLAY: 'wayland-0' }, run: fake.run })(), 'wtype')
})

test('paste resolves to null when no tool is available', async () => {
  const { run } = fakeRun([])
  assert.strictEqual(await createPaster({ platform: 'linux', env: { WAYLAND_DISPLAY: 'w' }, run })(), null)
  assert.strictEqual(await createPaster({ platform: 'win32', run, scriptDir: tmpDir() })(), null)
})
