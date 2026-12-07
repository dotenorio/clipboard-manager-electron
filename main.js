'use strict'

const path = require('node:path')
const { app, clipboard, dialog, globalShortcut, Notification } = require('electron')
const { createStore } = require('./lib/store')
const { createHistory, DEFAULT_LIMIT } = require('./lib/history')
const { createAutoLaunch } = require('./lib/auto_launch')
const { createTray } = require('./lib/tray')
const { setupWindows } = require('./lib/windows')
const { registerShortcuts } = require('./lib/shortcuts')

const title = 'Clipboard Manager Electron'
const POLL_INTERVAL_MS = 500

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    dialog.showMessageBox({
      type: 'info',
      title,
      message: `An instance of ${title} is already open`,
      buttons: ['Ok']
    })
  })

  // This is a tray app: closing every window must not quit it.
  app.on('window-all-closed', () => {})

  app.on('will-quit', () => globalShortcut.unregisterAll())

  app.whenReady().then(start)
}

function start () {
  if (process.platform === 'darwin') app.dock?.hide()
  if (process.platform === 'win32') app.setAppUserModelId('com.electron.clipboard-manager-electron')

  // Same file and keys as v3, so existing history survives the upgrade.
  // `firstTime: true` means the welcome notice was already shown.
  const store = createStore(path.join(app.getPath('userData'), 'copied.json'), {
    copied: [],
    autoLaunch: true,
    firstTime: false,
    copiedQty: DEFAULT_LIMIT
  })
  const history = createHistory(store)
  const autoLaunch = createAutoLaunch({ name: title, store })

  const { openAbout, openHistory } = setupWindows({
    title,
    history,
    onSelect: (text) => clipboard.writeText(text)
  })

  const { tray, refresh } = createTray({
    title,
    history,
    autoLaunch,
    onAbout: openAbout,
    onQuit: () => app.quit()
  })

  registerShortcuts({ history, tray, onOpenHistory: openHistory })
  watchClipboard(history, refresh)

  if (!store.get('firstTime')) {
    welcome(tray)
    store.set('firstTime', true)
    autoLaunch.enable().then(refresh)
  }
}

/** Polls the clipboard and records every new text. */
async function watchClipboard (history, onChange) {
  const read = () => clipboard.readText().catch(() => '')

  let previous = await read()
  if (history.add(previous)) onChange()

  let busy = false
  setInterval(async () => {
    if (busy) return
    busy = true
    try {
      const text = await read()
      if (text === previous) return
      previous = text
      if (history.add(text)) onChange()
    } finally {
      busy = false
    }
  }, POLL_INTERVAL_MS)
}

function welcome (tray) {
  const message = 'I\'ll stay here if you need me..'
  const icon = path.join(__dirname, 'icons/64x64.png')

  if (process.platform === 'win32') {
    tray.displayBalloon({ title, content: message, icon })
  } else if (Notification.isSupported()) {
    new Notification({ title, body: message, icon }).show()
  }
}
