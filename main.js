'use strict'

const path = require('node:path')
const { DatabaseSync } = require('node:sqlite')
const { app, clipboard, globalShortcut, Notification, systemPreferences } = require('electron')
const { createStore } = require('./lib/store')
const { createHistory, DEFAULT_LIMIT } = require('./lib/history')
const { createAutoLaunch } = require('./lib/auto_launch')
const { createTray } = require('./lib/tray')
const { setupWindows } = require('./lib/windows')
const { registerShortcuts } = require('./lib/shortcuts')
const { isNewer } = require('./lib/version')
const { createPaster } = require('./lib/paste')

const title = 'Clipboard Manager Electron'
const POLL_INTERVAL_MS = 500
// Time for the focus to return to the previous application before pasting.
const FOCUS_DELAY_MS = 150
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

  // Settings stay in the JSON file v3 used; `firstTime: true` means the
  // welcome notice was already shown. Clips live in SQLite.
  const store = createStore(path.join(app.getPath('userData'), 'copied.json'), {
    autoLaunch: true,
    firstTime: false,
    copiedQty: DEFAULT_LIMIT,
    pasteOnSelect: true
  })
  const db = new DatabaseSync(path.join(app.getPath('userData'), 'history.db'))
  db.exec('PRAGMA journal_mode = WAL')
  const history = createHistory({ db, settings: store })
  migrateJsonHistory(store, history)
  const autoLaunch = createAutoLaunch({ name: title, store })

  const paste = createPaster({
    scriptDir: app.getPath('userData'),
    isTrusted: () => systemPreferences.isTrustedAccessibilityClient(true)
  })

  const { openAbout, openHistory } = setupWindows({
    title,
    history,
    pasteEnabled: () => store.get('pasteOnSelect') === true,
    onSelect: async (text, { paste: wantsPaste }) => {
      await clipboard.writeText(text)
      if (!wantsPaste || store.get('pasteOnSelect') !== true) return
      // On macOS the previous application only gets the focus back once we hide.
      if (process.platform === 'darwin') app.hide()
      await new Promise((resolve) => setTimeout(resolve, FOCUS_DELAY_MS))
      if (!(await paste())) explainPasteOnce(store)
    }
  })

  const { tray, refresh } = createTray({
    title,
    history,
    autoLaunch,
    settings: store,
    onAbout: openAbout,
    onOpenHistory: () => openHistory(),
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

/**
 * Up to 4.0 the clips were kept in copied.json, oldest first. Move them into
 * the database once, then drop them from the JSON file so "Clear clipboard
 * history" really clears everything.
 */
function migrateJsonHistory (store, history) {
  const legacy = store.get('copied')
  if (!Array.isArray(legacy)) return
  if (legacy.length > 0 && history.count() === 0) history.importOldestFirst(legacy)
  store.set('copied', undefined)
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

/** Tells the user, once, why choosing a clip copied it without pasting it. */
function explainPasteOnce (store) {
  if (store.get('pasteHelpShown')) return
  store.set('pasteHelpShown', true)
  const body = {
    darwin: 'To paste automatically, allow Clipboard Manager Electron in System Settings → Privacy & Security → Accessibility.',
    win32: 'Windows did not allow sending the paste keystroke. Press Ctrl+V to paste.'
  }[process.platform] || 'To paste automatically, install xdotool (X11) or wtype (Wayland). Press Ctrl+V to paste.'
  if (Notification.isSupported()) new Notification({ title: 'Copied, not pasted', body }).show()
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
