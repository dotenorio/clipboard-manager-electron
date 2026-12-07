'use strict'

const fs = require('node:fs')
const path = require('node:path')

/**
 * Tiny synchronous JSON key/value store.
 *
 * Reads and writes the same `copied.json` file that v3 (lowdb) used,
 * so existing history and settings carry over on upgrade.
 */
function createStore (filePath, defaults = {}) {
  let data = {}

  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) data = parsed
  } catch (err) {
    if (err.code !== 'ENOENT') {
      // Keep the unreadable file around instead of silently overwriting it.
      const backup = `${filePath}.corrupt-${Date.now()}`
      try { fs.renameSync(filePath, backup) } catch {}
      console.warn(`Could not read ${filePath} (${err.message}); moved it to ${backup}`)
    }
  }

  data = { ...defaults, ...data }

  function save () {
    fs.mkdirSync(path.dirname(filePath), { recursive: true })
    const tmp = `${filePath}.tmp`
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2))
    fs.renameSync(tmp, filePath)
  }

  return {
    get: (key) => data[key],
    set (key, value) {
      data[key] = value
      save()
    }
  }
}

module.exports = { createStore }
