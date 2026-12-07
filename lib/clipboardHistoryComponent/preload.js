'use strict'

const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('clipboardHistory', {
  search: (query) => ipcRenderer.invoke('history:search', query),
  select: (text, options) => ipcRenderer.invoke('history:select', text, { paste: options?.paste === true }),
  close: () => ipcRenderer.invoke('history:close')
})
