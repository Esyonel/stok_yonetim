const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electron', {
    loadData: () => ipcRenderer.invoke('db:load').catch((e) => ({ success: false, error: e.message })),
    saveData: (data) => ipcRenderer.invoke('db:save', data).catch((e) => ({ success: false, error: e.message }))
});
