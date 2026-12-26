import { t } from '../i18n';
import { call, type PageProps } from '../bridge';
import { Card } from './common';

export function Settings({ state, lang, refresh }: PageProps) {
  const s = state.settings;
  const set = (patch: object) => call('setSettings', patch).then(refresh);
  const check = (k: 'demo' | 'speech' | 'spotter' | 'spotterSwap' | 'mapNames') => <label className="row"><input type="checkbox" checked={s[k]} onChange={(e) => set({ [k]: e.target.checked })} />{t(lang, k)}</label>;
  return (
    <div className="cards">
      <Card title={t(lang, 'settings')}>
        <label>{t(lang, 'language')}<select value={s.lang} onChange={(e) => set({ lang: e.target.value })}><option value="de">Deutsch</option><option value="en">English</option></select></label>
        <label>{t(lang, 'accent')}<select defaultValue={document.documentElement.dataset.accent ?? ''} onChange={(e) => {
          document.documentElement.dataset.accent = e.target.value;
          try { localStorage.setItem('accent', e.target.value); } catch { /* nur für diese Sitzung */ }
        }}>{[['', 'teal'], ['amber', 'amber'], ['blue', 'blue'], ['red', 'red']].map(([v, k]) => <option key={k} value={v}>{t(lang, 'c_' + k)}</option>)}</select></label>
        <label>{t(lang, 'gameChoice')}<select value={s.game} onChange={(e) => set({ game: e.target.value })}>{['auto', 'lmu', 'iracing', 'acevo'].map((v) => <option key={v} value={v}>{t(lang, 'g_' + v)}</option>)}</select></label>
        <label className="row"><input type="checkbox" defaultChecked={(() => { try { return localStorage.getItem('gameColors') !== 'off'; } catch { return true; } })()} onChange={(e) => {
          try { localStorage.setItem('gameColors', e.target.checked ? 'on' : 'off'); } catch { /* nur für diese Sitzung */ }
          if (!e.target.checked) document.documentElement.dataset.game = '';
        }} />{t(lang, 'gameColors')}</label>
        {check('demo')}{check('speech')}{check('spotter')}{check('spotterSwap')}{check('mapNames')}
        <label>{t(lang, 'reserve')}<input type="number" min="0" step="0.5" value={s.reserveLaps} onChange={(e) => set({ reserveLaps: Number(e.target.value) })} /></label>
        {(['treadLimit', 'tyreFront', 'tyreRear'] as const).map((k) => <label key={k}>{t(lang, k)}<input type="number" min="0" defaultValue={s[k]} onBlur={(e) => set({ [k]: Number(e.target.value) })} /></label>)}
        <label>{t(lang, 'port')}<input type="number" defaultValue={s.port} onBlur={(e) => set({ port: Number(e.target.value) })} /></label>
        <p>Version {state.version} · {t(lang, 'up_' + state.update.status, [state.update.version, state.update.percent])}</p>
        <button onClick={() => call('checkUpdate').then(refresh)}>{t(lang, 'checkUpdate')}</button>
        {state.update.status === 'ready' && <button className="primary" onClick={() => call('installUpdate')}>{t(lang, 'installNow')}</button>}
        <button onClick={() => call('openDataDir')}>{t(lang, 'dataDir')}</button>
        {state.sourceError && <p className="bad">{state.sourceError}</p>}
        <h2>{t(lang, 'legalTitle')}</h2>
        <label className="row"><input type="checkbox" checked={s.iracingOk} onChange={(e) => set({ iracingOk: e.target.checked })} />{t(lang, 'iracingOk')}</label>
        <p><small>{t(lang, 'disclaimer')}</small></p>
        <p><small>{t(lang, 'legalUse')}</small></p>
        <p><small>{t(lang, 'legalMarks')}</small></p>
      </Card>
      <Card title={t(lang, 'diagTitle')}>
        <p>{t(lang, 'diagHelp')}</p>
        <label className="row"><input type="checkbox" checked={s.diag} onChange={(e) => set({ diag: e.target.checked })} />{t(lang, 'diagOn')}</label>
        <button onClick={() => call('openDiagDir')}>{t(lang, 'diagOpen')}</button>
      </Card>
    </div>
  );
}
