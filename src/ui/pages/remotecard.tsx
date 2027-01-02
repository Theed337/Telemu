import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { t } from '../i18n';
import { call, type PageProps } from '../bridge';
import { Card } from './common';

/** Handy als Fernbedienung: einschalten, QR-Code scannen. */
export function RemoteCard({ state, lang, refresh }: PageProps) {
  const [pick, setPick] = useState(0);
  const urls = state.remoteUrls ?? [], url = urls[pick] ?? urls[0] ?? '';
  const [qr, setQr] = useState('');
  useEffect(() => { if (url) void QRCode.toDataURL(url, { margin: 2, width: 220 }).then(setQr); else setQr(''); }, [url]);
  const set = (patch: object) => call('setSettings', patch).then(refresh);
  const on = (state.settings as unknown as { remote?: boolean }).remote === true;
  return (
    <Card title={t(lang, 'rmTitle')}>
      <p>{t(lang, 'rmText')}</p>
      <label className="row"><input type="checkbox" checked={on} onChange={(e) => void set({ remote: e.target.checked })} />{t(lang, 'rmOn')}</label>
      {on && !url && <p>{t(lang, 'rmNoNet')}</p>}
      {on && url && <>
        <img src={qr} alt={t(lang, 'rmQr')} style={{ width: 220, height: 220 }} />
        <p><code style={{ wordBreak: 'break-all' }}>{url}</code></p>
        {urls.length > 1 && <label>{t(lang, 'rmNet')}<select value={pick} onChange={(e) => setPick(Number(e.target.value))}>{urls.map((u, i) => <option key={u} value={i}>{u.replace(/^http:\/\//, '').replace(/\/.*$/, '')}</option>)}</select></label>}
        <p><small>{t(lang, 'rmHelp')}</small></p>
        <button onClick={() => void set({ remoteToken: '' })}>{t(lang, 'rmNew')}</button>
      </>}
    </Card>
  );
}
