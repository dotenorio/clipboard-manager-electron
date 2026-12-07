'use strict'

/**
 * Returns the clips that contain every word of the query, ignoring case.
 * Loaded by the history window as a plain script and by the tests via require.
 */
function filterClips (clips, query) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (terms.length === 0) return clips
  return clips.filter(clip => {
    const text = clip.toLowerCase()
    return terms.every(term => text.includes(term))
  })
}

if (typeof module !== 'undefined') module.exports = { filterClips }
