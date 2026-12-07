'use strict'

const { clipboard, globalShortcut } = require('electron')

/**
 * CmdOrCtrl+Shift+0..9 copy clip #1..#10 (0 is the newest),
 * CmdOrCtrl+Shift+L opens the history window,
 * CmdOrCtrl+Shift+Y focuses the tray icon (Windows only).
 */
function registerShortcuts ({ history, tray, onOpenHistory }) {
  const register = (accelerator, action) => {
    if (!globalShortcut.register(accelerator, action)) {
      console.warn(`Shortcut ${accelerator} is already in use by another application`)
    }
  }

  for (let i = 0; i < 10; i++) {
    register(`CmdOrCtrl+Shift+${i}`, () => {
      const text = history.list()[i]
      if (text !== undefined) clipboard.writeText(text).catch(console.warn)
    })
  }

  register('CmdOrCtrl+Shift+L', onOpenHistory)

  if (process.platform === 'win32') {
    register('CmdOrCtrl+Shift+Y', () => tray.focus())
  }
}

module.exports = { registerShortcuts }
