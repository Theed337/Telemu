/** Automatische Updates aus den GitHub-Releases (electron-updater prüft die SHA-512-Summe). */
import { app } from 'electron';
import { autoUpdater } from 'electron-updater';

export class Updater {
  state = { status: 'idle' as 'idle' | 'checking' | 'current' | 'available' | 'downloading' | 'ready' | 'error', version: '', percent: 0 };
  private readonly busy: () => boolean;
  constructor(busy: () => boolean) { this.busy = busy; }

  /** wird gerufen, wenn eine neue Version bereitsteht und gefragt werden soll */
  onAvailable: (version: string) => void = () => {};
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
      if (!this.auto) this.onAvailable(i.version);
    });
    autoUpdater.on('download-progress', (p) => { this.state.percent = Math.round(p.percent); });
    autoUpdater.on('update-downloaded', (i) => {
      this.state = { status: 'ready', version: i.version, percent: 100 };
      // Laden wurde bestätigt: ohne laufende Session gleich installieren, sonst auf Knopfdruck bzw. beim Beenden
      setTimeout(() => { if (!this.busy()) this.install(); }, 1500);
    });
    autoUpdater.on('error', (e) => { this.state.status = 'error'; log(e); });
    this.check();
    // Auch während das Programm läuft nachsehen
    setInterval(() => { if (!['available', 'downloading', 'ready'].includes(this.state.status)) this.check(); }, 10 * 60_000);
  }
  check() { if (app.isPackaged) void autoUpdater.checkForUpdates().catch(() => { this.state.status = 'error'; }); }
  download() {
    if (this.state.status !== 'available') return;
    this.state.status = 'downloading';
    void autoUpdater.downloadUpdate().catch(() => { this.state.status = 'error'; });
  }
  install() { if (this.state.status === 'ready') autoUpdater.quitAndInstall(true, true); }
}
