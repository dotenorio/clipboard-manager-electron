'use strict'

const crypto = require('node:crypto')

// 0 means unlimited.
const LIMITS = [10, 25, 50, 100, 500, 1000, 10000, 0]
const DEFAULT_LIMIT = 1000

const hash = (text) => crypto.createHash('sha1').update(text).digest('hex')

/** Splits a search query into lowercase words. */
function terms (query) {
  return String(query || '').toLowerCase().split(/\s+/).filter(Boolean)
}

/**
 * Clipboard history in SQLite (`db` is a node:sqlite DatabaseSync).
 * Clips are ordered by id: copying a clip again moves it to the top.
 * The limit lives in `settings` as `copiedQty`, the key v3 used.
 */
function createHistory ({ db, settings }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS clips (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hash TEXT NOT NULL UNIQUE,
      text TEXT NOT NULL,
      copied_at INTEGER NOT NULL
    )
  `)
  // SQLite's lower() only knows ASCII; JavaScript's handles "Ã" and friends.
  db.function('js_lower', { deterministic: true }, (text) => String(text).toLowerCase())

  const statements = {
    remove: db.prepare('DELETE FROM clips WHERE hash = ?'),
    insert: db.prepare('INSERT INTO clips (hash, text, copied_at) VALUES (?, ?, ?)'),
    newest: db.prepare('SELECT text FROM clips ORDER BY id DESC LIMIT 1'),
    list: db.prepare('SELECT text FROM clips ORDER BY id DESC LIMIT ? OFFSET ?'),
    count: db.prepare('SELECT count(*) AS n FROM clips'),
    topIds: db.prepare('SELECT id FROM clips ORDER BY id DESC LIMIT 10'),
    trim: db.prepare('DELETE FROM clips WHERE id NOT IN (SELECT id FROM clips ORDER BY id DESC LIMIT ?)'),
    clear: db.prepare('DELETE FROM clips')
  }

  function limit () {
    const qty = settings.get('copiedQty')
    return Number.isInteger(qty) && qty >= 0 ? qty : DEFAULT_LIMIT
  }

  function trim () {
    if (limit() > 0) statements.trim.run(limit())
  }

  function insert (text) {
    const key = hash(text)
    statements.remove.run(key)
    statements.insert.run(key, text, Date.now())
  }

  function transaction (fn) {
    db.exec('BEGIN')
    try {
      fn()
      db.exec('COMMIT')
    } catch (err) {
      db.exec('ROLLBACK')
      throw err
    }
  }

  return {
    limit,

    count: () => statements.count.get().n,

    /** Newest first. */
    list: (count = -1, offset = 0) => statements.list.all(count, offset).map(row => row.text),

    /** The clip at a position, 0 being the newest. */
    at: (position) => statements.list.get(1, position)?.text,

    /** Adds text to the top. Returns false if nothing changed. */
    add (text) {
      if (typeof text !== 'string' || text === '') return false
      if (statements.newest.get()?.text === text) return false
      transaction(() => {
        insert(text)
        trim()
      })
      return true
    },

    /**
     * Clips containing every word of the query, newest first, at most `max`.
     * `position` is set for the ten newest clips (their Ctrl+Shift+N key).
     */
    search (query, max = 200) {
      const words = terms(query)
      const where = words.length
        ? 'WHERE ' + words.map(() => 'instr(js_lower(text), ?) > 0').join(' AND ')
        : ''
      const rows = db.prepare(`SELECT id, text FROM clips ${where} ORDER BY id DESC LIMIT ?`).all(...words, max)
      const matched = words.length
        ? db.prepare(`SELECT count(*) AS n FROM clips ${where}`).get(...words).n
        : statements.count.get().n
      const top = statements.topIds.all().map(row => row.id)
      return {
        items: rows.map(row => {
          const position = top.indexOf(row.id)
          return { text: row.text, position: position === -1 ? null : position }
        }),
        matched
      }
    },

    setLimit (qty) {
      settings.set('copiedQty', qty)
      trim()
    },

    clear () {
      statements.clear.run()
    },

    /** Imports clips stored oldest first (the v3/v4.0 JSON layout). */
    importOldestFirst (texts) {
      transaction(() => {
        for (const text of texts) {
          if (typeof text === 'string' && text !== '') insert(text)
        }
        trim()
      })
    }
  }
}

module.exports = { createHistory, terms, LIMITS, DEFAULT_LIMIT }
