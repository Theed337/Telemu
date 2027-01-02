import { useEffect, useState } from 'react';
import { t } from '../i18n';
import { call, type PageProps } from '../bridge';
import type { Agreement } from '../../core/engine/setupConsensus';
import { Card, Table } from './common';
import { TrackOptions } from './byTrack';

export function Agree({ lang, files }: { lang: PageProps['lang']; files: string[] }) {
  const [mine, setMine] = useState(''), [others, setOthers] = useState<string[]>([]);
  const [list, setList] = useState<Agreement[]>([]), [msg, setMsg] = useState('');
  const own = files.filter((f) => !/(^|[\\/])Telemu_/.test(f));
  const fail = (e: unknown) => setMsg(t(lang, /err_(cmp|setup)_\w+/.exec(String(e))?.[0] ?? 'err_setup_write'));
  const short = (n: string) => n.replace(/\.svm$/i, '').replace(/\\/g, ' / ');
  useEffect(() => {
    setMsg(''); setList([]);
    if (mine && others.length >= 2) call<Agreement[]>('setupAgree', mine, others).then(setList, fail);
  }, [mine, others, lang]);
  return (
    <Card title={t(lang, 'cmpTitle')} wide>
      <p><small>{t(lang, 'cmpIntro')}</small></p>
      <div className="form">
        <label>{t(lang, 'cmpMine')}<select value={mine} onChange={(e) => { setMine(e.target.value); setOthers([]); }}><option value="">–</option><TrackOptions files={own} /></select></label>
        <label>{t(lang, 'cmpAdd')}<select value="" disabled={!mine} onChange={(e) => e.target.value && setOthers((o) => [...new Set([...o, e.target.value])])}><option value="">–</option><TrackOptions files={own.filter((f) => f !== mine && !others.includes(f))} /></select></label>
      </div>
      {others.map((o) => <button key={o} onClick={() => setOthers((x) => x.filter((n) => n !== o))}>{short(o)} ×</button>)}
      {mine && others.length < 2 && <p>{t(lang, 'cmpNeed')}</p>}
      {others.length >= 2 && !msg && !list.length && <p>{t(lang, 'err_cmp_none')}</p>}
      {list.length > 0 && <>
        <Table head={[t(lang, 'cmpValue'), t(lang, 'cmpYours'), t(lang, 'cmpOthers'), t(lang, 'cmpAgree')]} rows={list.map((a) => [a.key.replace('Setting', ''), a.from, a.to, `${a.count} / ${a.of}`])} />
        <button onClick={() => call<string>('setupAgreeSave', mine, others).then((n) => setMsg(t(lang, 'cmpSaved', [n])), fail)}>{t(lang, 'cmpSave')}</button>
      </>}
      {msg && <p>{msg}</p>}
    </Card>
  );
}
