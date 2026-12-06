const {contextBridge, ipcRenderer} = require('electron');

contextBridge.exposeInMainWorld('electronBridge', {
  isElectron: true,
  platform: process.platform,
  saveBackupBytes: (bytes) => ipcRenderer.invoke('sqlite:save-bytes', Array.from(bytes)),
  loadBackupBytes: () => ipcRenderer.invoke('sqlite:load-bytes'),
});
