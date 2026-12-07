'use strict'

function parse (version) {
  const [core, pre = ''] = String(version).split('-', 2)
  const parts = core.split('.').map(n => parseInt(n, 10) || 0)
  return { parts, pre }
}

/** True if version `a` is newer than `b` (semver: 4.0.0-beta.1 < 4.0.0 < 4.0.1). */
function isNewer (a, b) {
  const va = parse(a)
  const vb = parse(b)
  for (let i = 0; i < 3; i++) {
    const diff = (va.parts[i] || 0) - (vb.parts[i] || 0)
    if (diff !== 0) return diff > 0
  }
  if (va.pre === vb.pre) return false
  if (va.pre === '') return true
  if (vb.pre === '') return false
  return va.pre.localeCompare(vb.pre, undefined, { numeric: true }) > 0
}

module.exports = { isNewer }
