'use strict'

function terms (query) {
  return query.toLowerCase().split(/\s+/).filter(Boolean)
}

/**
 * Returns the clips that contain every word of the query, ignoring case.
 * Loaded by the history window as a plain script and by the tests via require.
 */
function filterClips (clips, query) {
  const words = terms(query)
  if (words.length === 0) return clips
  return clips.filter(clip => {
    const text = clip.toLowerCase()
    return words.every(word => text.includes(word))
  })
}

/**
 * Splits text into parts, marking where the query's words appear,
 * e.g. ('Hello World', 'wor') -> [{ text: 'Hello ' }, { text: 'Wor', match: true }, { text: 'ld' }]
 */
function highlight (text, query) {
  const words = terms(query)
  const lower = text.toLowerCase()
  const marked = new Array(text.length).fill(false)
  for (const word of words) {
    let at = lower.indexOf(word)
    while (at !== -1) {
      marked.fill(true, at, at + word.length)
      at = lower.indexOf(word, at + word.length)
    }
  }
  const parts = []
  for (let i = 0; i < text.length; i++) {
    const last = parts[parts.length - 1]
    if (last && Boolean(last.match) === marked[i]) last.text += text[i]
    else parts.push(marked[i] ? { text: text[i], match: true } : { text: text[i] })
  }
  return parts
}

if (typeof module !== 'undefined') module.exports = { filterClips, highlight }
