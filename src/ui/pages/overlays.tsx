import { t } from '../i18n';
import { call, type PageProps } from '../bridge';
import { Card, Table } from './common';

export function Overlays({ state, lang, refresh }: PageProps) {
  const { settings } = state;
  const toggle = (id: string) => call('setSettings', { overlays: { ...settings.overlays, [id]: { ...settings.overlays[id], on: !settings.overlays[id]?.on } } }).then(refresh);
  const url = (id: string) => `http://127.0.0.1:${settings.port}/overlay?w=${id}`;
  return (
    <div className="cards">
      <Card title={t(lang, 'overlays')} wide>
        <p>{t(lang, 'overlayHelp')}</p>
        {state.serverError && <p className="bad">{state.serverError}</p>}
        <button className={state.edit ? 'primary' : ''} onClick={() => call('setEdit', !state.edit).then(refresh)}>{t(lang, 'editMode')}</button>
        <Table head={['', 'Overlay', t(lang, 'obsUrl'), '']} rows={state.widgets.map((id) => [
          <input type="checkbox" checked={!!settings.overlays[id]?.on} onChange={() => toggle(id)} />, t(lang, 'w_' + id), <code>{url(id)}</code>,
          <button onClick={() => navigator.clipboard.writeText(url(id))}>{t(lang, 'copy')}</button>])} />
        {state.lanUrls.map((u) => <p key={u}><code>{u}</code></p>)}
      </Card>
    </div>
  );
}
