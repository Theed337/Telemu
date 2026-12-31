/** KI-Assistent: Einrichtung in einem Schritt, Beschreibung und alle Fragen an einer Stelle. */
import { useEffect, useState } from 'react';
import { t } from '../i18n';
import { call, type PageProps } from '../bridge';
import { Card, More } from './common';
import { ASK_PHRASES, type AskId } from '../../core/engine/ask';
import type { VoiceStatus } from '../../main/voiceAsk';
import type { AiStatus } from '../../main/assistant';

type Status = { voice: VoiceStatus; ai: AiStatus };

export function AssistantPage({ lang, state, refresh }: PageProps) {
  const s = state.settings;
  const [status, setStatus] = useState<Status>({ voice: { state: 'off' }, ai: { keySet: false, waiting: false, limitUntil: 0 } });
  const [word, setWord] = useState(s.wakeWord), [key, setKey] = useState(''), [question, setQuestion] = useState('');
  useEffect(() => { const id = setInterval(() => void call<Status>('assistantStatus').then(setStatus), 700); return () => clearInterval(id); }, []);
  const set = (patch: object) => void call('setSettings', patch).then(refresh);
  const { voice, ai } = status;
  const heard = voice.heard;
  return (
    <div className="cards stack">
      <Card title={t(lang, 'askTitle')} wide>
        <label className="row"><input type="checkbox" checked={s.voiceAsk} onChange={(e) => set({ voiceAsk: e.target.checked })} />{t(lang, 'askOn')}</label>
        {s.voiceAsk && <p><b>{t(lang, 'ask_' + voice.state)}</b>{voice.error ? ` (${voice.error === 'nomic' ? t(lang, 'askNoMic') : voice.error === 'nolanguage' ? t(lang, 'askNoLang') : voice.error})` : ''}
          {heard ? ` · ${t(lang, 'askHeard')}: ${heard.what === 'low' ? t(lang, 'askUnsure') : heard.what === 'wake' ? s.wakeWord : heard.what === 'free' ? t(lang, 'askFree') : ASK_PHRASES[heard.what as AskId][lang][0]} (${heard.conf} %)` : ''}</p>}
        <label className="row">{t(lang, 'askWake')} <input value={word} onChange={(e) => setWord(e.target.value)} onBlur={() => set({ wakeWord: word.trim() || 'Hey Telemu' })} /></label>
        <More title={t(lang, 'aiWhat')}>
        <p>{t(lang, 'aiIntro', [s.wakeWord])}</p>
        <ol><li>{t(lang, 'aiHow1', [s.wakeWord])}</li><li>{t(lang, 'aiHow2')}</li><li>{t(lang, 'aiHow3')}</li></ol>
        </More>
      </Card>
      <Card title={t(lang, 'aiFreeTitle')} wide>
        {ai.keySet ? <>
          <p><b>{t(lang, ai.limitUntil ? 'aiAtLimit' : 'aiConnected')}</b>{ai.error && !ai.limitUntil ? ` · ${t(lang, 'ai_' + ai.error)}` : ''}</p>
          <label className="row"><input type="checkbox" checked={s.aiOn} onChange={(e) => set({ aiOn: e.target.checked })} />{t(lang, 'aiOnLabel')}</label>
          <div className="toolbar"><input value={question} placeholder={t(lang, 'aiTry')} onChange={(e) => setQuestion(e.target.value)} />
            <button className="primary" disabled={question.trim().length < 3} onClick={() => { void call('aiTest', question.trim()); setQuestion(''); }}>{t(lang, 'aiSend')}</button></div>
          {ai.last && <p><small>{ai.last.q}</small><br />{ai.last.a}</p>}
          <button onClick={() => void call('aiRemove').then(refresh)}>{t(lang, 'aiRemoveKey')}</button>
        </> : <>
          <p>{t(lang, 'aiSetup')}</p>
          <div className="toolbar"><button className="primary" onClick={() => void call('aiGetKey')}>{t(lang, 'aiGet')}</button></div>
          {ai.waiting && <p><b>{t(lang, 'aiWaiting')}</b></p>}
          <div className="toolbar"><input type="password" value={key} placeholder={t(lang, 'aiPaste')} onChange={(e) => setKey(e.target.value)} />
            <button disabled={!key.trim()} onClick={() => { void call('aiSetKey', key.trim()).then(refresh); setKey(''); }}>{t(lang, 'aiSave')}</button></div>
          {ai.error && <p>{t(lang, 'ai_' + ai.error)}</p>}
        </>}
        <p><small>{t(lang, 'aiPrivacy')}</small></p>
      </Card>
      <Card title={t(lang, 'aiFixed')} wide>
        <p><small>{t(lang, 'aiFixedHint', [s.wakeWord])}</small></p>
        <ul>{Object.values(ASK_PHRASES).map((p) => <li key={p.de[0]}><small>{p[lang].join(' · ')}</small></li>)}</ul>
      </Card>
    </div>
  );
}
