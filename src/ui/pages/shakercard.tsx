/** Einstellungen für Bass-Shaker: Gerät, Stärke, Effekte, Testknöpfe. */
import { useEffect, useState } from 'react';
import { t, type Lang } from '../i18n';
import { HAPTICS, HAPTIC_DEFAULT, type Haptic, type HapticConfig, type HapticOut } from '../../core/engine/haptics';
import { shake } from '../shaker';
import { Card } from './common';

const TEST: Record<Haptic, HapticOut> = {
  engine: { engine: { hz: 55, gain: 0.3 }, rumble: null, hits: [] },
  shift: { engine: null, rumble: null, hits: [{ hz: 55, gain: 0.9, ms: 90 }] },
  bumps: { engine: null, rumble: { hz: 45, gain: 0.8 }, hits: [] },
  impact: { engine: null, rumble: null, hits: [{ hz: 35, gain: 1, ms: 250 }] },
  aids: { engine: null, rumble: { hz: 40, gain: 0.7 }, hits: [] },
};

export function ShakerCard({ lang, config, save }: { lang: Lang; config: HapticConfig | undefined; save: (c: HapticConfig) => void }) {
  const c = { ...HAPTIC_DEFAULT, ...config };
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  useEffect(() => {
    const load = () => void navigator.mediaDevices?.enumerateDevices().then((all) => setDevices(all.filter((d) => d.kind === 'audiooutput' && d.deviceId !== 'default' && d.deviceId !== 'communications')));
    load(); navigator.mediaDevices?.addEventListener('devicechange', load);
    return () => navigator.mediaDevices?.removeEventListener('devicechange', load);
  }, []);
  return (
    <Card title={t(lang, 'hapTitle')} wide>
      <p>{t(lang, 'hapIntro')}</p>
      <label className="row">{t(lang, 'hapDevice')} <select value={c.device} onChange={(e) => save({ ...c, device: e.target.value })}>
        <option value="">{t(lang, 'hapNone')}</option><option value="default">{t(lang, 'hapDefault')}</option>
        {devices.map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `${t(lang, 'hapDevice')} ${i + 1}`}</option>)}</select></label>
      <label className="row"><input type="checkbox" checked={c.on} disabled={!c.device} onChange={(e) => save({ ...c, on: e.target.checked })} />{t(lang, 'hapOn')}</label>
      <label className="row">{t(lang, 'hapVolume')} <input type="range" min={0} max={100} step={5} value={c.volume} onChange={(e) => save({ ...c, volume: Number(e.target.value) })} /> {c.volume} %</label>
      {HAPTICS.map((k) => <div key={k} className="hap-fx">
        <label className="row"><input type="checkbox" checked={c.fx[k]} onChange={(e) => save({ ...c, fx: { ...c.fx, [k]: e.target.checked } })} />{t(lang, 'hap_' + k)}</label>
        <button disabled={!c.device} onClick={() => void shake(TEST[k], c.device, c.volume)}>{t(lang, 'hapTest')}</button>
      </div>)}
      <p><small>{t(lang, 'hapHint')}</small></p>
    </Card>
  );
}
