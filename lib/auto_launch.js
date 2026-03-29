const { getDB } = require('./db')
const AutoLaunch = require('auto-launch')
let clipboardManagerElectron = null

function initAutoLaunch () {
  if (!clipboardManagerElectron) {
    clipboardManagerElectron = new AutoLaunch({
      name: global.title || 'Clipboard Manager Electron',
      isHidden: true
    })
  }
  return clipboardManagerElectron
}

function toggle () {
  const db = getDB()
  const autoLaunch = initAutoLaunch()
  autoLaunch
    .isEnabled()
    .then((isEnabled) => {
      db.set('autoLaunch', !isEnabled)
        .write()

      if (isEnabled) {
        autoLaunch.disable()
      } else {
        autoLaunch.enable()
      }
    })
    .catch(() => { })
}

function isEnabled () {
  const db = getDB()
  return db.get('autoLaunch')
    .value()
}

module.exports = { toggle, isEnabled }
