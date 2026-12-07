'use strict'

const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('about', {
  getInfo: () => ipcRenderer.invoke('app:info')
})
