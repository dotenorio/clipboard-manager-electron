'use strict'

/** Shortens a clip for display. Single-line mode shows line breaks as `\n`. */
function truncate (text, length = 50, singleLine = true) {
  if (singleLine) text = text.trim().replace(/\r?\n/g, '\\n')
  return text.length > length ? text.substring(0, length) + '...' : text
}

/** Menu label for a clip. On Windows `&` marks a mnemonic, so it is doubled. */
function menuLabel (text, platform = process.platform) {
  const label = truncate(text)
  return platform === 'win32' ? label.replace(/&/g, '&&') : label
}

module.exports = { truncate, menuLabel }
