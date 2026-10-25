const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('buddy', {
  on: (ch, fn) => ipcRenderer.on(ch, (_e, d) => fn(d)),
  mouse: over => ipcRenderer.send('mouse', over),
  dismissCover: () => ipcRenderer.send('dismiss-cover'),
  moveOne: (name, cat) => ipcRenderer.send('move-one', { name, cat }),
  cleanFinished: () => ipcRenderer.send('clean-finished'),
  savePositions: p => ipcRenderer.send('save-positions', p),
  contextMenu: who => ipcRenderer.send('context-menu', who),
});
