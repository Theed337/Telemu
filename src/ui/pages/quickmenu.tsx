/** Taste auf dem Dash-Display: große Kacheln zum Ein- und Ausschalten, ohne ans Programm zu müssen. */
import { t } from '../i18n';
import { QUICK_OVERLAYS, QUICK_SWITCHES } from '../../core/quick';
import { call, type PageProps } from '../bridge';

export function QuickMenu({ lang, settings, open, setOpen, refresh, pages }: { lang: PageProps['lang']; settings: PageProps['state']['settings']; open: boolean; setOpen: (v: boolean) => void; refresh: () => void; pages: number }) {
  const run = (id: string) => void call('quickToggle', id).then(refresh);
  if (!open) return <button className="qm-open" onPointerDown={() => setOpen(true)}>☰ {t(lang, 'qm_menu')}</button>;
  const tile = (id: string, label: string, on: boolean) => <button key={id} className={on ? 'on' : ''} onClick={() => run(id)}><b>{label}</b><small>{t(lang, on ? 'qm_on' : 'qm_off')}</small></button>;
  return (
    <div className="qm">
      <div className="qm-head"><b>{t(lang, 'qm_title')}</b><button onClick={() => setOpen(false)}>✕ {t(lang, 'qm_close')}</button></div>
      <h3>{t(lang, 'st_audio')}</h3>
      <div className="qm-grid">
        {QUICK_SWITCHES.map((id) => tile(id, t(lang, 'st_' + id), settings[id]))}
        <button onClick={() => run('volDown')}><b>🔉 −</b><small>{settings.voiceVolume} %</small></button>
        <button onClick={() => run('volUp')}><b>🔊 +</b><small>{settings.voiceVolume} %</small></button>
      </div>
      <h3>{t(lang, 'st_screen')}</h3>
      <div className="qm-grid">{QUICK_OVERLAYS.map((id) => tile('ov:' + id, t(lang, 'w_' + id), !!settings.overlays[id]?.on))}</div>
      {pages > 1 && <div className="qm-grid">
        <button onClick={() => void call('deckPage', -1)}><b>◀ {t(lang, 'qm_page')}</b></button>
        <button onClick={() => void call('deckPage', 1)}><b>{t(lang, 'qm_page')} ▶</b></button>
      </div>}
    </div>
  );
}
