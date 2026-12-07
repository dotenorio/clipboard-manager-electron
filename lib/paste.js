'use strict'

const { execFile } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

// Electron cannot type into other applications, so the paste keystroke is
// sent by a tool that ships with each system.

// Windows Script Host starts in a fraction of the time PowerShell takes.
const WSH_SCRIPT = 'WScript.CreateObject("WScript.Shell").SendKeys("^v");\n'
// Fallback for machines where a company policy turned Windows Script Host off.
const POWERSHELL_COMMAND = "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('^v')"
const APPLESCRIPT = 'tell application "System Events" to keystroke "v" using command down'
const XDOTOOL = ['xdotool', ['key', '--clearmodifiers', 'ctrl+v']]

function runCommand (file, args) {
  return new Promise((resolve, reject) => {
    execFile(file, args, { timeout: 5000, windowsHide: true }, (err) => err ? reject(err) : resolve())
  })
}

/** Runs the first command that succeeds. Returns its name, or null if none did. */
async function firstThatWorks (run, commands) {
  for (const [file, args] of commands) {
    try {
      await run(file, args)
      return file
    } catch {}
  }
  return null
}

/**
 * Creates `paste()`, which presses Ctrl+V (Cmd+V on macOS) in whatever
 * application has the focus. It resolves to the tool used, or null when
 * pasting is not possible here; the text is on the clipboard either way.
 */
function createPaster ({
  platform = process.platform,
  env = process.env,
  run = runCommand,
  scriptDir,
  isTrusted = () => true
}) {
  function wshScript () {
    const file = path.join(scriptDir, 'paste.js')
    if (!fs.existsSync(file)) {
      fs.mkdirSync(scriptDir, { recursive: true })
      fs.writeFileSync(file, WSH_SCRIPT)
    }
    return file
  }

  return async function paste () {
    switch (platform) {
      case 'win32':
        return firstThatWorks(run, [
          ['cscript', ['//nologo', '//E:JScript', wshScript()]],
          ['powershell', ['-NoProfile', '-NonInteractive', '-Command', POWERSHELL_COMMAND]]
        ])
      case 'darwin':
        // Needs the Accessibility permission; isTrusted(true) asks for it.
        if (!isTrusted()) return null
        return firstThatWorks(run, [['osascript', ['-e', APPLESCRIPT]]])
      default:
        return firstThatWorks(run, env.WAYLAND_DISPLAY
          ? [['wtype', ['-M', 'ctrl', 'v', '-m', 'ctrl']], ['ydotool', ['key', '29:1', '47:1', '47:0', '29:0']], XDOTOOL]
          : [XDOTOOL])
    }
  }
}

module.exports = { createPaster, WSH_SCRIPT, POWERSHELL_COMMAND, APPLESCRIPT }
