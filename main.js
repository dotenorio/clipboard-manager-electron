'use strict'

const path = require('node:path')
const { app, clipboard, globalShortcut, Notification } = require('electron')
const { createStore } = require('./lib/store')
const { createHistory, DEFAULT_LIMIT } = require('./lib/history')
const { createAutoLaunch } = require('./lib/auto_launch')
const { createTray } = require('./lib/tray')
const { setupWindows } = require('./lib/windows')
const { registerShortcuts } = require('./lib/shortcuts')
const { isNewer } = require('./lib/version')

const title = 'Clipboard Manager Electron'
const POLL_INTERVAL_MS = 500
// How long a new launch waits for an older running copy to quit.
const HANDOVER_TIMEOUT_MS = 3000

// Set once the app is running: what to do when it is launched again.
let onLaunchedAgain = () => {}

acquireSingleInstanceLock().then((acquired) => {
  if (!acquired) return app.quit()

  app.on('second-instance', (event, argv, cwd, data) => {
    if (data && isNewer(data.version, app.getVersion())) {
      // A newer version is starting: step aside so it can take over.
      app.quit()
    } else {
      onLaunchedAgain()
    }
  })

  // This is a tray app: closing every window must not quit it.
  app.on('window-all-closed', () => {})

  app.on('will-quit', () => globalShortcut.unregisterAll())

  app.whenReady().then(start)
})

/**
 * Only one copy may run. If one is already running, it is told our version:
 * an older copy quits and we take over, otherwise it shows its window and
 * we give up after a short wait.
 */
function acquireSingleInstanceLock () {
  const data = { version: app.getVersion() }
  if (app.requestSingleInstanceLock(data)) return Promise.resolve(true)

  return new Promise((resolve) => {
    const started = Date.now()
    const timer = setInterval(() => {
      if (app.requestSingleInstanceLock(data)) {
        clearInterval(timer)
        resolve(true)
      } else if (Date.now() - started > HANDOVER_TIMEOUT_MS) {
        clearInterval(timer)
        resolve(false)
      }
    }, 250)
  })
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
  onLaunchedAgain = openHistory

  if (!store.get('firstTime')) {
    welcome(tray)
    store.set('firstTime', true)
    autoLaunch.enable().then(refresh)
  } else if (app.isPackaged && autoLaunch.isEnabled()) {
    // Point start-with-system at this copy, in case the app was moved or updated.
    autoLaunch.enable()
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
