'use strict'

const AutoLaunch = require('auto-launch')

/**
 * Start-with-system setting. The store keeps the user's choice so the menu
 * checkbox can be drawn synchronously; auto-launch applies it to the OS.
 */
function createAutoLaunch ({ name, store }) {
  const launcher = new AutoLaunch({ name, isHidden: true })

  async function set (enabled) {
    try {
      if (enabled) await launcher.enable()
      else await launcher.disable()
      store.set('autoLaunch', enabled)
    } catch (err) {
      console.warn('Could not change start-with-system setting:', err.message)
    }
  }

  return {
    isEnabled: () => store.get('autoLaunch') === true,
    enable: () => set(true),
    toggle: async () => set(!(await launcher.isEnabled().catch(() => false)))
  }
}

module.exports = { createAutoLaunch }
