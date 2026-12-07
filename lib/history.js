'use strict'

const LIMITS = [10, 25, 50, 75, 100]
const DEFAULT_LIMIT = LIMITS[0]

/**
 * Clipboard history backed by a store.
 *
 * Stored as `copied` (oldest first, newest last) and `copiedQty` (the limit),
 * the same layout as v3, so old data keeps working.
 */
function createHistory (store) {
  function raw () {
    const copied = store.get('copied')
    return Array.isArray(copied) ? copied.filter(item => typeof item === 'string') : []
  }

  function limit () {
    const qty = store.get('copiedQty')
    return Number.isInteger(qty) && qty > 0 ? qty : DEFAULT_LIMIT
  }

  function save (items) {
    store.set('copied', items.slice(-limit()))
  }

  return {
    /** Items newest first. */
    list: () => raw().reverse(),

    limit,

    /** Adds text to the top of the history. Returns false if nothing changed. */
    add (text) {
      if (typeof text !== 'string' || text === '') return false
      const items = raw()
      if (items[items.length - 1] === text) return false
      save([...items.filter(item => item !== text), text])
      return true
    },

    setLimit (qty) {
      store.set('copiedQty', qty)
      save(raw())
    },

    clear () {
      store.set('copied', [])
    }
  }
}

module.exports = { createHistory, LIMITS, DEFAULT_LIMIT }
