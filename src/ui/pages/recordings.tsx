import { useEffect, useState } from 'react';
import { t } from '../i18n';
import { call, type PageProps } from '../bridge';
import { Card, Table } from './common';

export function Recordings({ state, lang, refresh }: PageProps) {
  const [files, setFiles] = useState<{ name: string; size: number; modified: number }[]>([]);
  const [msg, setMsg] = useState('');
  useEffect(() => { void call<typeof files>('recordings').then(setFiles).catch((e) => setMsg(String(e))); }, [state.telemetryDir]);
  const run = (name: string) => { setMsg('…'); call<number>('importRecording', name).then((n) => setMsg(t(lang, 'imported') + n)).catch((e) => setMsg(String(e.message ?? e))); };
  return (
    <div className="cards">
      <Card title={t(lang, 'recordings')} tag="DuckDB" wide>
        <p>{state.telemetryDir || t(lang, 'noDir')}</p>
        <button onClick={() => call('chooseTelemetryDir').then(refresh)}>{t(lang, 'chooseDir')}</button>
        <p>{msg}</p>
        <Table head={['', 'MB', t(lang, 'date'), '']} rows={files.map((f) => [f.name, (f.size / 1e6).toFixed(1), new Date(f.modified).toLocaleString(lang), <button onClick={() => run(f.name)}>{t(lang, 'import')}</button>])} />
      </Card>
    </div>
  );
}
