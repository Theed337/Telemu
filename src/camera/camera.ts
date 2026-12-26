/** Läuft im Kamerafenster: Kamera → Gesichtserkennung → Zahlen an das Hauptprogramm. */
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { FovAdvisor, HeadFilter, distanceFor, gaze, poseFromMatrix, screenSize, TRACK_DEFAULTS, TRACK_IDLE, ZERO, type Pose, type TrackSettings, type TrackStatus } from '../core/tracking';

import { ICE } from '../core/relay/protocol';
import { relaySocket } from '../core/relay/socket';

const api = (window as any).telemu as { call(name: string, ...args: unknown[]): Promise<any> };
const $ = (id: string) => document.getElementById(id)!;
const video = $('video') as HTMLVideoElement, canvas = $('draw') as HTMLCanvasElement;

let s: TrackSettings = TRACK_DEFAULTS, lang = 'de', relay = '';
let stopPhone = () => {};
const source = () => (s.camera === 'phone' ? `phone:${relay}:${s.phoneCode}` : s.camera);
let landmarker: FaceLandmarker | null = null, stream: MediaStream | null = null, opened = '', gpu = false;
let centerSeq = -1, cameras: TrackStatus['cameras'] = [], error = '', modelError = '', fps = 0, lastFrame = 0, lastVideo = -1;
const head = new HeadFilter(), advisor = new FovAdvisor();
let last: TrackStatus = { ...TRACK_IDLE, state: 'loading' };
const L = (de: string, en: string) => (lang === 'de' ? de : en);

function release() {
  stopPhone(); stopPhone = () => {};
  stream?.getTracks().forEach((t) => t.stop());
  stream = null; video.srcObject = null;
}

const CAMERA_ERRORS: Record<string, [string, string]> = {
  NotAllowedError: ['Zugriff auf die Kamera verweigert. Windows: Einstellungen → Datenschutz → Kamera → Desktop-Apps erlauben.', 'Camera access denied. Windows: Settings → Privacy → Camera → allow desktop apps.'],
  NotReadableError: ['Die Kamera wird schon von einem anderen Programm benutzt.', 'The camera is already used by another program.'],
  NotFoundError: ['Keine Kamera gefunden.', 'No camera found.'],
  OverconstrainedError: ['Die gewählte Kamera ist nicht angeschlossen.', 'The selected camera is not connected.'],
};

/** Das Handy sendet (role=cam), dieses Fenster empfängt (role=view). */
function openPhone() {
  let pc: RTCPeerConnection | null = null;
  const reset = () => { pc?.close(); pc = null; stream = null; video.srcObject = null; };
  const socket = relaySocket({ code: s.phoneCode, host: relay }, 'view', async (m) => {
    try {
      if (m.type === 'offer') {
        reset();
        pc = new RTCPeerConnection({ iceServers: ICE });
        pc.ontrack = (e) => {
          // kein Puffer: lieber ein Bild auslassen als verspätet lenken
          Object.assign(e.receiver, { jitterBufferTarget: 0, playoutDelayHint: 0 });
          stream = e.streams[0]; video.srcObject = stream; error = ''; void video.play().catch(() => {}); };
        pc.onicecandidate = (e) => { if (e.candidate) socket.send({ type: 'ice', candidate: e.candidate }); };
        pc.onconnectionstatechange = () => { if (pc?.connectionState === 'failed') error = L('Keine direkte Verbindung zum Handy. Sind beide im selben WLAN?', 'No direct connection to the phone. Same Wi-Fi?'); };
        await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp });
        await pc.setLocalDescription(await pc.createAnswer());
        socket.send({ type: 'answer', sdp: pc.localDescription!.sdp });
      } else if (m.type === 'ice') await pc?.addIceCandidate(m.candidate);
      else if (m.type === 'cam' && !m.on) reset();
    } catch (e) { error = String((e as Error)?.message ?? e); }
  }, () => {});
  stopPhone = () => { socket.close(); reset(); };
}

async function openCamera() {
  opened = source();
  release();
  error = '';
  if (s.camera === 'phone') { openPhone(); return; }
  try {
    const size = { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } };
    stream = await navigator.mediaDevices.getUserMedia({ video: s.camera ? { ...size, deviceId: { exact: s.camera } } : size });
    video.srcObject = stream;
    await video.play();
    cameras = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput').map((d, i) => ({ id: d.deviceId, label: d.label || `Kamera ${i + 1}` }));
    stream.getVideoTracks()[0].onended = () => { error = L('Verbindung zur Kamera verloren.', 'Camera disconnected.'); release(); };
  } catch (e) {
    const known = CAMERA_ERRORS[(e as Error).name];
    error = known ? L(...known) : String(e);
  }
}

async function loadModel() {
  gpu = s.gpu;
  landmarker?.close(); landmarker = null;
  const files = await FilesetResolver.forVisionTasks('telemu-cam://app');
  landmarker = await FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: 'telemu-cam://app/face_landmarker.task', delegate: gpu ? 'GPU' : 'CPU' },
    runningMode: 'VIDEO', numFaces: 1, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true,
  });
}

function draw(points: { x: number; y: number }[] | undefined) {
  canvas.width = video.videoWidth; canvas.height = video.videoHeight;
  const g = canvas.getContext('2d')!;
  g.clearRect(0, 0, canvas.width, canvas.height);
  if (!points) return;
  g.fillStyle = '#2fd17c';
  for (let i = 0; i < points.length; i += 4) g.fillRect(points[i].x * canvas.width - 1, points[i].y * canvas.height - 1, 2, 2);
}

function show(st: TrackStatus) {
  $('dot').className = st.face ? 'on' : '';
  $('state').textContent = st.error || (st.waiting ? L('Warte auf das Handy …', 'Waiting for the phone …') : '') || (st.state === 'loading' ? L('Lädt …', 'Loading …') : st.face ? L(`Gesicht erkannt · ${st.fps} Bilder/s`, `Face found · ${st.fps} fps`) : L('Kein Gesicht zu sehen', 'No face visible'));
  $('big').textContent = s.fov && st.fovV ? `FOV ${st.fovV}°` : '';
  let hint = '';
  if (s.fov && s.gameFov > 0 && st.distance) {
    const diff = Math.round(st.distance - distanceFor(screenSize(s).h, s.gameFov));
    hint = Math.abs(diff) <= 1 ? L('✓ Bildschirm steht richtig', '✓ Screen position is right') : diff > 0 ? L(`Bildschirm ${diff} cm näher`, `Move screen ${diff} cm closer`) : L(`Bildschirm ${-diff} cm weiter weg`, `Move screen ${-diff} cm away`);
  }
  $('hint').textContent = hint;
  $('pose').textContent = `${s.head ? `Yaw ${st.out.yaw.toFixed(0)}° · Pitch ${st.out.pitch.toFixed(0)}°` : ''}${s.fov && st.distance ? ` · ${L('Abstand', 'Distance')} ${Math.round(st.distance)} cm${s.calibrated || s.distMode === 'manual' ? '' : L(' (nicht kalibriert)', ' (not calibrated)')}` : ''}`;
  $('center').textContent = L('Geradeaus setzen (Strg+Umschalt+Z)', 'Set straight ahead (Ctrl+Shift+Z)');
}

async function step() {
  const now = performance.now();
  let pose: Pose | null = null, face = false, g: TrackStatus['gaze'] = null, raw = 0;
  let send = false;
  if (landmarker && stream && video.readyState >= 2 && video.currentTime !== lastVideo) {
    lastVideo = video.currentTime;
    const r = landmarker.detectForVideo(video, now);
    const m = r.facialTransformationMatrixes?.[0]?.data;
    face = !!m;
    if (m) { pose = poseFromMatrix(m); raw = pose.z; }
    if (s.eyes && r.faceBlendshapes?.[0]) g = gaze(r.faceBlendshapes[0].categories);
    draw(r.faceLandmarks?.[0]);
    fps = lastFrame ? Math.round(0.9 * fps + 0.1 * (1000 / (now - lastFrame))) : 0;
    lastFrame = now;
    const out = s.head ? head.update(pose, s, now) : ZERO;
    const fov = s.fov ? advisor.update(face || s.distMode === 'manual' ? raw * s.distFactor : null, s, now) : null;
    if (fov?.changed && s.voice && fov.vertical) speechSynthesis.speak(new SpeechSynthesisUtterance(`F O V ${fov.vertical}`));
    last = { state: 'running', face, fps, head: pose ?? ZERO, out, gaze: g, raw, distance: fov?.distance ?? 0, fovV: fov?.vertical ?? 0, fovH: fov?.horizontal ?? 0, cameras };
    send = true;
  } else if (now - lastFrame > 700) {
    // keine neuen Bilder mehr (Handy weg, Kamera hängt): wie „kein Gesicht“
    draw(undefined); fps = 0;
    last = { ...last, face: false, fps: 0, out: s.head ? head.update(null, s, now) : ZERO, gaze: null, cameras };
    send = true;
  }
  const problem = modelError || error;
  const status: TrackStatus = problem ? { ...last, state: 'error', error: problem, face: false, cameras } : { ...last, waiting: s.camera === 'phone' && !stream };
  const reply = await api.call('trackFrame', status, send && s.head ? status.out : null);
  s = reply.settings; lang = reply.lang; relay = reply.relay;
  if (reply.center !== centerSeq) { centerSeq = reply.center; head.recenter(); }
  show(status);
  if (!s.head && !s.fov) { release(); window.close(); return false; }
  if (source() !== opened) await openCamera();
  if (s.gpu !== gpu) await loadModel();
  return true;
}

async function run() {
  const first = await api.call('trackFrame', last, null);
  s = first.settings; lang = first.lang; relay = first.relay; centerSeq = first.center;
  $('center').onclick = () => head.recenter();
  addEventListener('beforeunload', release);
  try { await loadModel(); } catch (e) { modelError = L('Die Gesichtserkennung konnte nicht starten: ', 'Face detection could not start: ') + String((e as Error)?.message ?? e).split('\n')[0]; }
  await openCamera();
  if (!error && !modelError) last = { ...last, state: 'running' };
  const tick = async () => {
    const t0 = performance.now();
    let again = true;
    // auf das nächste Kamerabild warten und es sofort verarbeiten, statt im festen Takt nachzusehen
    if (s.head && stream && video.currentTime === lastVideo && t0 - lastFrame < 700) { setTimeout(tick, 4); return; }
    try { again = await step(); } catch (e) { error = String(e); }
    // ohne Head-Tracking reichen wenige Bilder für den Abstand
    if (again) setTimeout(tick, s.head ? 4 : Math.max(0, 200 - (performance.now() - t0)));
  };
  void tick();
}
void run();
