'use strict'

const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('clipboardHistory', {
  list: () => ipcRenderer.invoke('history:list'),
  select: (text) => ipcRenderer.invoke('history:select', text),
  close: () => ipcRenderer.invoke('history:close')
})
