/** Knöpfe der Fenster über dem Spiel. In OBS oder im Browser gibt es diese Brücke nicht. */
import { contextBridge, ipcRenderer } from 'electron';
contextBridge.exposeInMainWorld('overlayCtl', (action: string) => ipcRenderer.send('overlay-ctl', action));
