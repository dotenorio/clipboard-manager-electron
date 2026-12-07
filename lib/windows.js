'use strict'

const path = require('node:path')
const { BrowserWindow, ipcMain, app, nativeTheme, screen, shell } = require('electron')

const REPO_URL = 'https://github.com/dotenorio/clipboard-manager-electron'
// The history window shows at most this many clips; refine the search for more.
const MAX_RESULTS = 200

const secureWebPreferences = (preload) => ({
  preload: path.join(__dirname, preload),
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true
})

const background = () => nativeTheme.shouldUseDarkColors ? '#1c1c1f' : '#f6f6f7'

/** Opens a window once; later calls focus the existing one. */
function singleton (create) {
  let win = null
  return () => {
    if (win && !win.isDestroyed()) {
      win.show()
      win.focus()
      return win
    }
    win = create()
    win.on('closed', () => { win = null })
    return win
  }
}

/** Centers a window horizontally, a bit above the middle, on the screen under the mouse. */
function placeNearCursor (width, height) {
  const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  return {
    x: Math.round(workArea.x + (workArea.width - width) / 2),
    y: Math.round(workArea.y + (workArea.height - height) / 3)
  }
}

function setupWindows ({ title, history, onSelect, pasteEnabled = () => false }) {
  const openAbout = singleton(() => {
    const win = new BrowserWindow({
      width: 340,
      height: 360,
      resizable: false,
      minimizable: false,
      maximizable: false,
      show: false,
      title: `About ${title}`,
      backgroundColor: background(),
      icon: path.join(__dirname, '..', 'icons/64x64.png'),
      webPreferences: secureWebPreferences('about_preload.js')
    })
    win.removeMenu()
    // Links open in the browser, never inside the app.
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (url.startsWith('https://')) shell.openExternal(url)
      return { action: 'deny' }
    })
    win.once('ready-to-show', () => win.show())
    win.loadFile(path.join(__dirname, '..', 'index.html'))
    return win
  })

  let historyWin = null
  const openHistory = singleton(() => {
    const width = 560
    const height = 460
    historyWin = new BrowserWindow({
      width,
      height,
      ...placeNearCursor(width, height),
      frame: false,
      resizable: false,
      minimizable: false,
      maximizable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      show: false,
      title: 'Clipboard history',
      backgroundColor: background(),
      webPreferences: secureWebPreferences('clipboardHistoryComponent/preload.js')
    })
    const win = historyWin
    win.removeMenu()
    win.once('ready-to-show', () => {
      win.show()
      win.focus()
    })
    // Behaves like a picker: clicking anywhere else closes it.
    win.on('blur', () => { if (!win.isDestroyed()) win.close() })
    win.loadFile(path.join(__dirname, 'clipboardHistoryComponent', 'index.html'))
    return win
  })

  const fromHistoryWindow = (event) =>
    historyWin && !historyWin.isDestroyed() && event.sender === historyWin.webContents

  ipcMain.handle('app:info', () => ({
    name: title,
    version: app.getVersion(),
    repository: REPO_URL
  }))

  ipcMain.handle('history:search', (event, query) => {
    if (!fromHistoryWindow(event)) return { items: [], matched: 0, total: 0, paste: false }
    return {
      ...history.search(String(query || ''), MAX_RESULTS),
      total: history.count(),
      paste: pasteEnabled()
    }
  })

  ipcMain.handle('history:select', (event, text, options) => {
    if (!fromHistoryWindow(event) || typeof text !== 'string') return
    // Close first, so the application the user came from gets the focus back.
    historyWin.close()
    onSelect(text, { paste: options?.paste === true })
  })

  ipcMain.handle('history:close', (event) => {
    if (fromHistoryWindow(event)) historyWin.close()
  })

  return { openAbout, openHistory }
}

module.exports = { setupWindows }
