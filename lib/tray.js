'use strict'

const path = require('node:path')
const { Tray, Menu, clipboard, dialog, nativeImage } = require('electron')
const { LIMITS } = require('./history')
const { menuLabel } = require('./labels')

// How many clips appear directly in the tray menu, and how many more in the
// "More" submenu. Everything else is reached through search.
const TOP_LEVEL_CLIPS = 10
const SUBMENU_CLIPS = 30

const formatLimit = (limit) => limit === 0 ? 'Unlimited' : `${limit.toLocaleString('en-US')} clips`
// Sorts limits ascending with 0 (unlimited) last.
const byLimit = (a, b) => (a || Infinity) - (b || Infinity)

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
function createTray ({ title, history, autoLaunch, settings, onAbout, onOpenHistory, onQuit }) {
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
    const total = history.count()
    const template = history.list(TOP_LEVEL_CLIPS).map(clipItem)
    const more = history.list(SUBMENU_CLIPS, TOP_LEVEL_CLIPS)

    if (more.length > 0) {
      template.push({
        label: `More ${more.length} ${more.length === 1 ? 'clip' : 'clips'}...`,
        submenu: more.map(text => ({
          label: menuLabel(text),
          click: () => clipboard.writeText(text)
        }))
      })
    }

    if (template.length > 0) {
      template.push({
        label: total > TOP_LEVEL_CLIPS ? `Search all ${total.toLocaleString('en-US')} clips...` : 'Search clips...',
        accelerator: process.platform !== 'linux' ? 'CmdOrCtrl+Shift+L' : undefined,
        registerAccelerator: false,
        click: onOpenHistory
      })
      template.push({ type: 'separator' })
    }

    const limits = LIMITS.includes(history.limit()) ? LIMITS : [...LIMITS, history.limit()].sort(byLimit)

    template.push(
      {
        label: `Clipboard history limit (${formatLimit(history.limit())})`,
        submenu: limits.map(limit => ({
          label: formatLimit(limit),
          type: 'radio',
          checked: limit === history.limit(),
          click: () => changeLimit(limit)
        }))
      },
      {
        label: 'Clear clipboard history',
        click: confirmClear
      },
      { type: 'separator' },
      {
        label: 'Paste when choosing from search',
        type: 'checkbox',
        checked: settings.get('pasteOnSelect') === true,
        click: (item) => {
          settings.set('pasteOnSelect', item.checked)
          refresh()
        }
      },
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

  async function changeLimit (limit) {
    const lost = limit === 0 ? 0 : history.count() - limit
    if (lost > 0) {
      const { response } = await dialog.showMessageBox({
        title: 'Lower history limit',
        type: 'question',
        message: `Keep only the newest ${formatLimit(limit)}?`,
        detail: `${lost.toLocaleString('en-US')} older ${lost === 1 ? 'clip' : 'clips'} will be deleted. This cannot be undone.`,
        buttons: ['Delete older clips', 'Cancel'],
        defaultId: 1,
        cancelId: 1
      })
      if (response !== 0) return refresh()
    }
    history.setLimit(limit)
    refresh()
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
