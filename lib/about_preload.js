'use strict'

const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('about', {
  getVersion: () => ipcRenderer.invoke('app:version')
})
