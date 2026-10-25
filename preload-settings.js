const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('settings', {
  get: () => ipcRenderer.invoke('cfg:get'),
  save: cfg => ipcRenderer.invoke('cfg:save', cfg),
  previewClean: () => ipcRenderer.invoke('cfg:preview-clean'),
  resetPositions: () => ipcRenderer.invoke('cfg:reset-positions'),
  autostart: on => ipcRenderer.invoke('cfg:autostart', on),
  open: which => ipcRenderer.invoke('cfg:open', which),
  uninstall: () => ipcRenderer.invoke('cfg:uninstall'),
  quit: () => ipcRenderer.invoke('cfg:quit'),
});
