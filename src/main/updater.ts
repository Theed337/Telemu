/** Automatische Updates aus den GitHub-Releases (electron-updater prüft die SHA-512-Summe). */
import { app } from 'electron';
import { autoUpdater } from 'electron-updater';

export class Updater {
  state = { status: 'idle' as 'idle' | 'checking' | 'current' | 'downloading' | 'ready' | 'error', version: '', percent: 0 };
  private readonly busy: () => boolean;
  constructor(busy: () => boolean) { this.busy = busy; }

  start(log: (e: unknown) => void) {
    if (!app.isPackaged) return;
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.on('checking-for-update', () => { this.state.status = 'checking'; });
    autoUpdater.on('update-not-available', () => { this.state.status = 'current'; });
    autoUpdater.on('update-available', (i) => { this.state = { status: 'downloading', version: i.version, percent: 0 }; });
    autoUpdater.on('download-progress', (p) => { this.state.percent = Math.round(p.percent); });
    autoUpdater.on('update-downloaded', (i) => {
      this.state = { status: 'ready', version: i.version, percent: 100 };
      // Sofort installieren und neu starten, außer man sitzt gerade im Auto: dann beim Beenden
      setTimeout(() => { if (!this.busy()) this.install(); }, 4000);
    });
    autoUpdater.on('error', (e) => { this.state.status = 'error'; log(e); });
    this.check();
  }
  check() { if (app.isPackaged) void autoUpdater.checkForUpdates().catch(() => { this.state.status = 'error'; }); }
  install() { if (this.state.status === 'ready') autoUpdater.quitAndInstall(true, true); }
}
