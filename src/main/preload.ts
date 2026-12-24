import { contextBridge, ipcRenderer } from 'electron';
contextBridge.exposeInMainWorld('telemu', {
  call: (name: string, ...args: unknown[]) => ipcRenderer.invoke('api', name, ...args),
  onSnapshot: (cb: (s: unknown) => void) => {
    const h = (_: unknown, s: unknown) => cb(s);
    ipcRenderer.on('snapshot', h);
    return () => ipcRenderer.removeListener('snapshot', h);
  },
});
