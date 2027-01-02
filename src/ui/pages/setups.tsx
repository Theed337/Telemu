import { useEffect, useState } from 'react';
import { t } from '../i18n';
import { call, type PageProps } from '../bridge';
import { diffSetups, parseSetup, type SetupValue } from '../../core/engine/setup';
import { Card, Table } from './common';
import { SetupLearn } from './learn';
import { Agree } from './agree';
import { Workshop } from './workshop';
import { CarSetup } from './carsetup';
import { TrackOptions } from './byTrack';

export function Setups({ lang, snap }: PageProps) {
  const [files, setFiles] = useState<string[]>([]);
  const [names, setNames] = useState(['', '']);
  const [values, setValues] = useState<SetupValue[][]>([[], []]);
  const [msg, setMsg] = useState('');
  // neue Telemu-Dateien sollen ohne Neustart in der Liste stehen
  useEffect(() => { const load = () => void call<string[]>('setups').then(setFiles); load(); const timer = setInterval(load, 5000); return () => clearInterval(timer); }, []);
  const pick = async (i: number, name: string) => {
    setNames((n) => n.map((x, k) => (k === i ? name : x)));
    const v = name ? parseSetup(await call<string>('setupRead', name)) : [];
    setValues((old) => old.map((x, k) => (k === i ? v : x)));
  };
  const [a, b] = values;
  const [folders, setFolders] = useState<string[]>([]);
  const [folder, setFolder] = useState('');
  const [added, setAdded] = useState('');
  useEffect(() => { void call<string[]>('setupFolders').then(setFolders); }, []);
  const importSetup = () => call<string[]>('setupImport', folder).then((names) => { if (names.length) { setAdded(t(lang, 'stAdded', [names.join(', '), folder])); void call<string[]>('setups').then(setFiles); } });
  const [shop, setShop] = useState(false);
  const tabs = <div className="toolbar">{[false, true].map((w) => <button key={String(w)} className={shop === w ? 'primary' : ''} onClick={() => setShop(w)}>{t(lang, w ? 'wsTab' : 'wsTabLearn')}</button>)}</div>;
  if (shop) return <>{tabs}<div className="cards"><Workshop lang={lang} files={files} /></div></>;
  return (
    <>{tabs}
    <div className="cards">
      <Card title={t(lang, 'stImport')} wide>
        <p>{t(lang, folders.length ? 'stImportHelp' : 'stNoFolders')}</p>
        {!!folders.length && <div className="toolbar">
          <select value={folder} aria-label={t(lang, 'stTrack')} onChange={(e) => { setFolder(e.target.value); setAdded(''); }}><option value="">{t(lang, 'stTrack')}</option>{folders.map((x) => <option key={x}>{x}</option>)}</select>
          <button className="primary" disabled={!folder} onClick={() => void importSetup()}>{t(lang, 'stPick')}</button>
        </div>}
        {added && <p>{added}</p>}
      </Card>
      <CarSetup lang={lang} files={files} />
      <SetupLearn lang={lang} files={files} track={snap?.frame.source === 'live' ? snap.frame.session?.track : undefined} />
      <Agree lang={lang} files={files} />
      <Card title={t(lang, 'setups')} wide>
        {!files.length && <p>{t(lang, 'noSetups')}</p>}
        <div className="form">{[0, 1].map((i) => (
          <label key={i}>Setup {i ? 'B' : 'A'}<select value={names[i]} onChange={(e) => pick(i, e.target.value)}><option value="">–</option><TrackOptions files={files} /></select></label>
        ))}</div>
        {names[0] && <button onClick={() => call<string>('setupBackup', names[0]).then((p) => setMsg(t(lang, 'backedUp', [p])))}>{t(lang, 'backupSetup')}</button>}
        {msg && <p>{msg}</p>}
      </Card>
      {a.length > 0 && <Card title={b.length ? t(lang, 'differences') : names[0]} wide>
        {b.length
          ? <Table head={['', 'A', 'B']} rows={diffSetups(a, b).map((d) => [d.key, d.a, d.b])} />
          : <Table head={['', '']} rows={a.map((v) => [v.key, v.value])} />}
      </Card>}
    </div>
    </>
  );
}
