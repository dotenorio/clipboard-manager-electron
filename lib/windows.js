'use strict'

const path = require('node:path')
const { BrowserWindow, ipcMain, app } = require('electron')

const secureWebPreferences = (preload) => ({
  preload: path.join(__dirname, preload),
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true
})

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

function setupWindows ({ title, history, onSelect }) {
  const openAbout = singleton(() => {
    const win = new BrowserWindow({
      width: 320,
      height: 270,
      resizable: false,
      minimizable: false,
      maximizable: false,
      title,
      icon: path.join(__dirname, '..', 'icons/64x64.png'),
      webPreferences: secureWebPreferences('about_preload.js')
    })
    win.removeMenu()
    win.loadFile(path.join(__dirname, '..', 'index.html'))
    return win
  })

  let historyWin = null
  const openHistory = singleton(() => {
    historyWin = new BrowserWindow({
      width: 400,
      height: 400,
      title: 'Clipboard history',
      webPreferences: secureWebPreferences('clipboardHistoryComponent/preload.js')
    })
    historyWin.removeMenu()
    historyWin.loadFile(path.join(__dirname, 'clipboardHistoryComponent', 'index.html'))
    return historyWin
  })

  const fromHistoryWindow = (event) =>
    historyWin && !historyWin.isDestroyed() && event.sender === historyWin.webContents

  ipcMain.handle('app:version', () => app.getVersion())

  ipcMain.handle('history:list', (event) => {
    if (!fromHistoryWindow(event)) return []
    return history.list()
  })

  ipcMain.handle('history:select', (event, text) => {
    if (!fromHistoryWindow(event) || typeof text !== 'string') return
    onSelect(text)
    historyWin.close()
  })

  return { openAbout, openHistory }
}

module.exports = { setupWindows }
