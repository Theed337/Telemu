/** Seite fürs Handy: Es wird zur Kamera für Telemu (Kopf-Tracking und Sitzabstand).
 *  Das Bild geht per WebRTC direkt zum PC; der Server bringt die beiden nur zusammen. */
export const PHONE_HTML = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="referrer" content="no-referrer"><title>Telemu Handy-Kamera</title>
<style>body{margin:0;padding:16px;background:#05090c;color:#e8eaed;font:16px system-ui,sans-serif;text-align:center}
video{width:100%;max-height:60vh;background:#000}video.front{transform:scaleX(-1)}
button{background:#2fd9bd;color:#04110e;border:0;padding:14px 22px;margin:10px 4px 0;font-size:16px;font-weight:700}button.alt{background:#152028;color:#e8eaed}
small{color:#8fa0ad;display:block;margin-top:12px}</style></head><body>
<h2>TELEMU Handy-Kamera</h2>
<video id="v" muted playsinline autoplay></video>
<p id="state">Tippe auf „Kamera starten“.</p>
<button id="go">Kamera starten</button><button id="flip" class="alt" hidden>Kamera wechseln</button>
<small>Handy fest am Bildschirm befestigen, ans Ladekabel, im gleichen WLAN wie der PC. Diese Seite offen lassen.<br>Das Bild geht direkt an deinen PC und wird nirgends gespeichert.</small>
<script>
(function () {
  var code = location.hash.slice(1).toUpperCase(), v = document.getElementById('v'), stateEl = document.getElementById('state');
  var go = document.getElementById('go'), flip = document.getElementById('flip');
  var ICE = [{ urls: 'stun:stun.cloudflare.com:3478' }], peers = {}, stream = null, ws = null, facing = 'user', lock = null;
  var say = function (t) { stateEl.textContent = t; };
  if (!/^[A-Z0-9]{8,16}$/.test(code)) { say('Der Link ist unvollständig. Bitte den QR-Code in Telemu neu scannen.'); go.hidden = true; return; }
  function send(m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }
  function drop(id) { if (peers[id]) { peers[id].close(); delete peers[id]; } }
  function offer(id) {
    drop(id);
    var pc = peers[id] = new RTCPeerConnection({ iceServers: ICE });
    pc.onicecandidate = function (e) { if (e.candidate) send({ type: 'ice', to: id, candidate: e.candidate }); };
    pc.onconnectionstatechange = function () {
      if (pc.connectionState === 'connected') say('Verbunden – der PC bekommt dein Bild.');
      else if (pc.connectionState === 'failed') say('Keine direkte Verbindung. Sind Handy und PC im selben WLAN?');
    };
    stream.getTracks().forEach(function (t) { pc.addTrack(t, stream); });
    pc.createOffer().then(function (o) { return pc.setLocalDescription(o); }).then(function () { send({ type: 'offer', to: id, sdp: pc.localDescription.sdp }); });
  }
  function connect() {
    ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/room/' + code + '?role=cam');
    ws.onopen = function () { say('Warte auf den PC … (in Telemu „Kamera starten“)'); };
    ws.onmessage = function (e) {
      var m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (m.type === 'viewer') offer(m.id);
      else if (m.type === 'answer' && peers[m.from]) peers[m.from].setRemoteDescription({ type: 'answer', sdp: m.sdp });
      else if (m.type === 'ice' && peers[m.from]) peers[m.from].addIceCandidate(m.candidate).catch(function () {});
      else if (m.type === 'gone') drop(m.id);
    };
    ws.onclose = function (e) {
      Object.keys(peers).forEach(drop);
      if (e.code === 4000) { say('Ein anderes Gerät hat übernommen.'); return; }
      say('Verbindung unterbrochen, neuer Versuch …'); setTimeout(connect, 2000);
    };
  }
  function awake() { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { lock = l; }, function () {}); }
  function start() {
    say('Kamera wird geöffnet …');
    if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
    navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } }).then(function (s) {
      stream = s; v.srcObject = s; v.className = facing === 'user' ? 'front' : '';
      go.hidden = true; flip.hidden = false; awake();
      if (!ws) connect();
      else Object.keys(peers).forEach(function (id) { peers[id].getSenders().forEach(function (x) { x.replaceTrack(s.getVideoTracks()[0]); }); });
    }, function () { say('Kein Zugriff auf die Kamera. Bitte im Browser erlauben.'); });
  }
  go.onclick = start;
  flip.onclick = function () { facing = facing === 'user' ? 'environment' : 'user'; start(); };
  document.addEventListener('visibilitychange', function () { if (!document.hidden && stream) awake(); });
})();
</script></body></html>`;
