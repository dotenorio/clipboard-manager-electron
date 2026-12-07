'use strict'

const path = require('node:path')
const { Tray, Menu, clipboard, dialog, nativeImage } = require('electron')
const { LIMITS } = require('./history')
const { menuLabel } = require('./labels')

// How many clips appear directly in the tray menu; the rest go in a submenu.
const TOP_LEVEL_CLIPS = 10

const ICONS = {
  linux: 'icons/64x64.png',
  win32: 'icons/icon.ico',
  // 16x16@2x.png sits next to it and is picked up automatically on Retina screens.
  darwin: 'icons/16x16.png'
}

function loadIcon () {
  const file = ICONS[process.platform] || ICONS.linux
  return nativeImage.createFromPath(path.join(__dirname, '..', file))
}

/**
 * Creates the tray icon and returns `refresh()`, which rebuilds the menu
 * from the current state. The menu is always derived from the history,
 * never patched in place.
 */
function createTray ({ title, history, autoLaunch, onAbout, onQuit }) {
  const tray = new Tray(loadIcon())
  tray.setToolTip('Click to show your clipboard history')

  function clipItem (text, index) {
    return {
      label: menuLabel(text),
      type: 'radio',
      // Every copy moves to the top, so the newest clip is what is on the clipboard.
      checked: index === 0,
      // Display only: the real shortcuts are registered globally in shortcuts.js.
      // Linux tray menus cannot show accelerators (GTK logs an error per item).
      accelerator: index < 10 && process.platform !== 'linux' ? `CmdOrCtrl+Shift+${index}` : undefined,
      registerAccelerator: false,
      click: () => clipboard.writeText(text)
    }
  }

  function buildMenu () {
    const clips = history.list()
    const top = clips.slice(0, TOP_LEVEL_CLIPS)
    const more = clips.slice(TOP_LEVEL_CLIPS)
    const template = top.map(clipItem)

    if (more.length > 0) {
      template.push({
        label: `More ${more.length} ${more.length === 1 ? 'clip' : 'clips'}...`,
        submenu: more.map(text => ({
          label: menuLabel(text),
          click: () => clipboard.writeText(text)
        }))
      })
    }

    if (template.length > 0) template.push({ type: 'separator' })

    template.push(
      {
        label: `Clipboard history limit (${history.limit()} clips)`,
        submenu: LIMITS.map(limit => ({
          label: `${limit} clips`,
          type: 'radio',
          checked: limit === history.limit(),
          click: () => {
            history.setLimit(limit)
            refresh()
          }
        }))
      },
      {
        label: 'Clear clipboard history',
        click: confirmClear
      },
      { type: 'separator' },
      {
        label: 'Start with system',
        type: 'checkbox',
        checked: autoLaunch.isEnabled(),
        click: async () => {
          await autoLaunch.toggle()
          refresh()
        }
      },
      { label: `About ${title}`, click: onAbout },
      { label: 'Exit', click: onQuit }
    )

    return Menu.buildFromTemplate(template)
  }

  async function confirmClear () {
    const { response } = await dialog.showMessageBox({
      title: 'Clear clipboard history',
      type: 'question',
      message: 'Do you really want to clear your clipboard history? This action cannot be reversed!',
      buttons: ['Yes, clear', 'No, thanks'],
      defaultId: 1,
      cancelId: 1
    })
    if (response !== 0) return
    history.clear()
    refresh()
  }

  let menu = null
  function refresh () {
    menu = buildMenu()
    tray.setContextMenu(menu)
  }

  // Some Linux desktops only open the menu on right-click without this.
  tray.on('click', () => tray.popUpContextMenu(menu))

  refresh()

  return { tray, refresh }
}

module.exports = { createTray }
