'use strict'

const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('clipboardHistory', {
  search: (query) => ipcRenderer.invoke('history:search', query),
  select: (text) => ipcRenderer.invoke('history:select', text),
  close: () => ipcRenderer.invoke('history:close')
})
