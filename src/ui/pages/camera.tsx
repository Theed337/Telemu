import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { makeCode } from '../../core/relay/protocol';
import { call, type PageProps } from '../bridge';
import { Card, Stat } from './common';
import { TRACK_DEFAULTS, TRACK_IDLE, distanceFor, phoneUrl, screenSize, type TrackSettings, type TrackStatus } from '../../core/tracking';

type Status = TrackStatus & { model: boolean };

export function CameraPage({ state, lang, refresh }: PageProps) {
  const L = (de: string, en: string) => (lang === 'de' ? de : en);
  const s: TrackSettings = { ...TRACK_DEFAULTS, ...state.settings.track };
  const [st, setSt] = useState<Status>({ ...TRACK_IDLE, model: true });
  const [tape, setTape] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    const id = setInterval(() => { void call<Status>('trackStatus').then(setSt); }, 250);
    return () => clearInterval(id);
  }, []);
  const [qr, setQr] = useState('');
  const phone = s.camera === 'phone' && s.phoneCode && state.settings.relay ? phoneUrl(state.settings.relay, s.phoneCode) : '';
  useEffect(() => { if (phone) void QRCode.toDataURL(phone, { margin: 2, width: 220 }).then(setQr); else setQr(''); }, [phone]);
  const newCode = () => makeCode((b) => crypto.getRandomValues(b));
  const set = (patch: Partial<TrackSettings>) => call('setSettings', { track: { ...s, ...patch } }).then(refresh);
  const running = st.state !== 'off';
  const fail = (e: unknown) => setError(String(e).includes('model-missing') ? L('Die Erkennungsdatei fehlt. Bitte Telemu neu installieren.', 'The detection file is missing. Please reinstall Telemu.') : String(e));
  const start = () => { setError(''); call('trackStart').catch(fail); };
  const check = (k: keyof TrackSettings, label: string) => <label className="row"><input type="checkbox" checked={s[k] as boolean} onChange={(e) => set({ [k]: e.target.checked })} />{label}</label>;
  const range = (k: keyof TrackSettings, label: string, min: number, max: number, step: number, unit = '') => (
    <label>{label}: {s[k] as number}{unit}<input type="range" min={min} max={max} step={step} value={s[k] as number} onChange={(e) => set({ [k]: Number(e.target.value) })} /></label>
  );
  const num = (k: keyof TrackSettings, label: string, min = 0) => <label>{label}<input type="number" min={min} key={String(s[k])} defaultValue={s[k] as number} onBlur={(e) => set({ [k]: Number(e.target.value) })} /></label>;
  const target = s.gameFov > 0 ? distanceFor(screenSize(s).h, s.gameFov) : 0;
  return (
    <div className="cards">
      <Card title={L('Kamera', 'Camera')} wide>
        {!st.model && <div className="msg warn"><p>{L('Die Erkennungsdatei fehlt in dieser Installation. Bitte Telemu neu installieren.', 'The detection file is missing from this installation. Please reinstall Telemu.')}</p></div>}
        {check('head', L('Head-Tracking', 'Head tracking'))}
        {check('fov', L('Sitzabstand und FOV', 'Seat distance and FOV'))}
        {check('autostart', L('Beim Programmstart automatisch starten', 'Start automatically with the program'))}
        <label>{L('Kamera', 'Camera')}<select value={s.camera} onChange={(e) => set({ camera: e.target.value, ...(e.target.value === 'phone' && !s.phoneCode ? { phoneCode: newCode() } : {}) })}>
          <option value="">{L('Standardkamera', 'Default camera')}</option>
          <option value="phone">{L('Handy (QR-Code, ohne App)', 'Phone (QR code, no app)')}</option>
          {st.cameras.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select></label>
        {phone && <div className="qr">
          {qr && <img src={qr} alt="QR" width="220" height="220" />}
          <div>
            <p>{L('1. Mit der Handykamera scannen und die Seite öffnen. 2. Auf dem Handy „Kamera starten“. 3. Hier „Kamera starten“.', '1. Scan with your phone and open the page. 2. Tap “Start camera” on the phone. 3. Press “Start camera” here.')}</p>
            <p><small>{L('Handy fest am Bildschirm befestigen, ans Ladekabel, selbes WLAN. Den QR-Code niemandem zeigen (auch nicht im Stream). Nach dem Wechsel der Kamera neu kalibrieren.', 'Fix the phone to the screen, plug it in, same Wi-Fi. Don’t show this QR code to anyone (not on stream either). Recalibrate after changing cameras.')}</small></p>
            <p><code>{phone}</code></p>
            <button onClick={() => set({ phoneCode: newCode() })}>{L('Neuen Code erzeugen', 'New code')}</button>
          </div>
        </div>}
        <button className="primary" disabled={!s.head && !s.fov} onClick={start}>{running ? L('Kamerafenster zeigen', 'Show camera window') : L('Kamera starten', 'Start camera')}</button>
        {running && <button onClick={() => call('trackStop')}>{L('Kamera aus', 'Camera off')}</button>}
        {(error || st.error) && <p className="bad">{error || st.error}</p>}
        <p><small>{L('Die Liste der USB-Kameras erscheint nach dem ersten Start. Bilder werden nie gespeichert; das Handybild geht nur direkt an diesen PC.', 'USB cameras are listed after the first start. Images are never stored; the phone video goes only to this PC.')}</small></p>
      </Card>

      <Card title="Head-Tracking">
        <p>{L('Einmalig: OpenTrack installieren, Eingang „UDP over network“ (Port unten), Ausgang „freetrack 2.0 Enhanced“, dann dort „Start“ drücken.', 'Once: install OpenTrack, input “UDP over network” (port below), output “freetrack 2.0 Enhanced”, then press “Start” there.')}</p>
        <div className="stats">
          <Stat k={L('Gesicht', 'Face')} v={running ? (st.face ? L('erkannt', 'found') : L('nicht zu sehen', 'not visible')) : '–'} />
          <Stat k={L('Kopf links/rechts · hoch/runter', 'Head yaw · pitch')} v={st.face ? `${st.head.yaw.toFixed(0)}° · ${st.head.pitch.toFixed(0)}°` : '–'} />
          <Stat k={L('Spielkamera', 'Game camera')} v={running && s.head ? `${st.out.yaw.toFixed(0)}° · ${st.out.pitch.toFixed(0)}°` : '–'} />
          {s.eyes && <Stat k={L('Blick', 'Gaze')} v={st.gaze ? `${st.gaze.h > 0.2 ? L('links', 'left') : st.gaze.h < -0.2 ? L('rechts', 'right') : L('Mitte', 'centre')} · ${st.gaze.v > 0.2 ? L('oben', 'up') : st.gaze.v < -0.2 ? L('unten', 'down') : L('Mitte', 'centre')}` : '–'} />}
        </div>
        <button onClick={() => call('trackCenter')}>{L('Kalibrieren: jetzt geradeaus schauen (Strg+Umschalt+Z)', 'Calibrate: look straight ahead now (Ctrl+Shift+Z)')}</button>
        {range('sensYaw', L('Empfindlichkeit links/rechts', 'Horizontal sensitivity'), 0.5, 8, 0.5, '×')}
        {range('sensPitch', L('Empfindlichkeit hoch/runter', 'Vertical sensitivity'), 0, 6, 0.5, '×')}
        {range('maxYaw', L('Größter Drehwinkel links/rechts', 'Max yaw'), 20, 180, 5, '°')}
        {range('maxPitch', L('Größter Winkel hoch/runter', 'Max pitch'), 10, 90, 5, '°')}
        {range('smooth', L('Glättung', 'Smoothness'), 0, 1, 0.05)}
        {range('deadzone', L('Totzone', 'Deadzone'), 0, 10, 0.5, '°')}
        {check('invertYaw', L('Links/rechts umkehren', 'Invert horizontal'))}
        {check('invertPitch', L('Hoch/runter umkehren', 'Invert vertical'))}
        {check('roll', L('Kopfneigung übertragen', 'Transfer head roll'))}
        {check('lean', L('Vorlehnen und Seitwärtsbewegen übertragen', 'Transfer leaning'))}
        {check('eyes', L('Blickrichtung anzeigen (ungenau, steuert die Spielkamera nicht)', 'Show gaze direction (rough, does not move the game camera)'))}
        {check('gpu', L('Grafikkarte nutzen (entlastet den Prozessor)', 'Use graphics card (less CPU load)'))}
        {num('port', 'UDP-Port', 1024)}
      </Card>

      <Card title="Smart FOV">
        <div className="stats">
          <Stat k={L('Sitzabstand', 'Seat distance')} v={st.distance ? `${Math.round(st.distance)} cm` : '–'} />
          <Stat k={L('Monitor', 'Monitor')} v={`${s.inches}″ ${s.aspect === 'res' ? `${s.resW}×${s.resH}` : s.aspect}`} />
          <Stat k={L('Empfohlen (vertikal)', 'Recommended (vertical)')} v={st.fovV ? `${st.fovV}°` : '–'} />
          <Stat k={L('Horizontal', 'Horizontal')} v={st.fovH ? `${st.fovH}°` : '–'} />
          <Stat k={L('Im Spiel eingestellt', 'Set in game')} v={s.gameFov ? `${s.gameFov}°` : '–'} />
          <Stat k="Status" v={!s.fov ? L('aus', 'off') : s.fovManual ? L('von Hand', 'manual') : s.distMode === 'manual' ? L('Abstand von Hand', 'manual distance') : s.autoUpdate ? L('automatisch', 'automatic') : L('festgehalten', 'held')} />
        </div>
        <p><small>{L('Telemu stellt das FOV nicht selbst im Spiel um. LMU nutzt das vertikale FOV (Grafik → Visuals oder Tasten im Auto). Gerechnet wird für einen flachen Einzelbildschirm.', 'Telemu does not change the FOV in the game. LMU uses vertical FOV (graphics → visuals or in-car keys). Calculated for one flat screen.')}</small></p>
        {num('gameFov', L('Dein FOV im Spiel (Schiebehilfe, 0 = aus)', 'Your in-game FOV (screen helper, 0 = off)'))}
        {target > 0 && <p>{L(`Dafür muss der Bildschirm ${Math.round(target)} cm von deinen Augen entfernt sein.`, `The screen must be ${Math.round(target)} cm from your eyes for that.`)}</p>}
        {num('inches', L('Bildschirmdiagonale in Zoll', 'Screen diagonal in inches'), 10)}
        <label>{L('Format', 'Aspect')}<select value={s.aspect} onChange={(e) => set({ aspect: e.target.value })}>{['16:9', '16:10', '21:9', '32:9', 'res'].map((v) => <option key={v} value={v}>{v === 'res' ? L('aus der Auflösung', 'from resolution') : v}</option>)}</select></label>
        {num('resW', L('Auflösung Breite', 'Resolution width'))}{num('resH', L('Auflösung Höhe', 'Resolution height'))}
        <label>{L('Abstand', 'Distance')}<select value={s.distMode} onChange={(e) => set({ distMode: e.target.value as TrackSettings['distMode'] })}><option value="camera">{L('mit der Kamera messen', 'measure with camera')}</option><option value="manual">{L('von Hand eingeben', 'enter manually')}</option></select></label>
        {s.distMode === 'manual' && num('manualCm', L('Abstand Augen–Bildschirm in cm', 'Eye-to-screen distance in cm'), 20)}
        {s.distMode === 'camera' && <>
          <p><small>{L('Kalibrieren (einmal): Kamera fest am Bildschirm, damit sie beim Verschieben mitwandert. Hinsetzen, mit dem Maßband von den Augen zum Bildschirm messen, Wert eintragen.', 'Calibrate (once): fix the camera to the screen so it moves with it. Sit down, measure eyes to screen with a tape and enter the value.')}</small></p>
          <label>{L('Gemessen in cm', 'Measured in cm')}<input type="number" min="20" value={tape} onChange={(e) => setTape(e.target.value)} /></label>
          <button disabled={!st.face || !(Number(tape) >= 20)} onClick={() => set({ distFactor: Number(tape) / st.raw, calibrated: true })}>{L('Jetzt kalibrieren', 'Calibrate now')}</button>
          {s.calibrated && <small> ✓ {L('kalibriert', 'calibrated')}</small>}
        </>}
        {check('autoUpdate', L('Automatisch aktualisieren', 'Update automatically'))}
        {range('interval', L('Aktualisierungsintervall', 'Update interval'), 1, 10, 1, ' s')}
        {range('minChange', L('Mindeständerung', 'Minimum change'), 1, 10, 1, '°')}
        {num('fovMin', L('FOV mindestens', 'Minimum FOV'))}{num('fovMax', L('FOV höchstens', 'Maximum FOV'))}
        {num('fovManual', L('FOV von Hand vorgeben (0 = berechnen)', 'Override FOV (0 = calculate)'))}
        {check('voice', L('Neuen Wert ansagen', 'Speak new value'))}
      </Card>
    </div>
  );
}
