/** Automatische Updates aus den GitHub-Releases (electron-updater prüft die SHA-512-Summe). */
import { app } from 'electron';
import { autoUpdater } from 'electron-updater';

export class Updater {
  state = { status: 'idle' as 'idle' | 'checking' | 'current' | 'available' | 'downloading' | 'ready' | 'error', version: '', percent: 0 };
  // Nur für den automatischen Test nach jedem Release: ohne Nachfrage laden
  private readonly auto = process.env.TELEMU_AUTO_UPDATE === '1';

  start(log: (e: unknown) => void) {
    if (!app.isPackaged) return;
    autoUpdater.autoDownload = this.auto;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.on('checking-for-update', () => { this.state.status = 'checking'; });
    autoUpdater.on('update-not-available', () => { this.state.status = 'current'; });
    autoUpdater.on('update-available', (i) => {
      this.state = { status: this.auto ? 'downloading' : 'available', version: i.version, percent: 0 };
    });
    autoUpdater.on('download-progress', (p) => { this.state.percent = Math.round(p.percent); });
    autoUpdater.on('update-downloaded', (i) => {
      this.state = { status: 'ready', version: i.version, percent: 100 };
      // Geladen wird nur nach einem Klick: danach ohne weitere Fragen installieren und neu starten
      setTimeout(() => this.install(), 1500);
    });
    autoUpdater.on('error', (e) => { this.state.status = 'error'; log(e); });
    this.check();
    // Auch während das Programm läuft nachsehen
    setInterval(() => { if (!['available', 'downloading', 'ready'].includes(this.state.status)) this.check(); }, 10 * 60_000);
  }
  check() { if (app.isPackaged) void autoUpdater.checkForUpdates().catch(() => { this.state.status = 'error'; }); }
  /** Ein Klick: laden, installieren, neu starten. */
  download() {
    if (this.state.status === 'ready') return this.install();
    if (this.state.status !== 'available') return;
    this.state.status = 'downloading';
    void autoUpdater.downloadUpdate().catch(() => { this.state.status = 'error'; });
  }
  install() { if (this.state.status === 'ready') autoUpdater.quitAndInstall(true, true); }
}
