/** 3D-Ansicht: Auto drehen und direkt darauf malen. Gezeichnet wird nur bei Änderungen (kein Dauerlauf). */
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { demoCar, loadModel } from './car3d';
import { t } from '../i18n';

export interface ModelFile { name: string; bytes: Uint8Array }
interface Props {
  lang: 'de' | 'en';
  /** Zeichenfläche mit der aktuellen Lackierung; `version` zählt bei jeder Änderung hoch */
  texture: HTMLCanvasElement; version: number; model: ModelFile | null; orbitOnly: boolean;
  onDown: (x: number, y: number) => void; onMove: (x: number, y: number, shift: boolean) => void; onUp: () => void;
  onError: (message: string) => void;
}
const VIEWS = { camLeft: [0, 1.2, 7], camRight: [0, 1.2, -7], camFront: [7, 1.4, 0], camRear: [-7, 1.6, 0], camTop: [0.01, 8, 0] } as const;

export function View3D(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  latest.current = props;
  const scene = useRef<{ draw: () => void; paint: THREE.MeshPhysicalMaterial; map: THREE.CanvasTexture | null; car: THREE.Object3D | null; root: THREE.Scene; camera: THREE.PerspectiveCamera; controls: OrbitControls } | null>(null);
  const [parts, setParts] = useState<THREE.Mesh[]>([]);
  const [, setTick] = useState(0);
  const [ready, setReady] = useState(0);

  useEffect(() => {
    const el = host.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
    catch { latest.current.onError('3D nicht verfügbar (WebGL)'); return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    el.appendChild(renderer.domElement);
    const root = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    const pmrem = new THREE.PMREMGenerator(renderer);
    root.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    const sun = new THREE.DirectionalLight(0xffffff, 1.2); sun.position.set(4, 8, 5); root.add(sun);
    root.add(new THREE.GridHelper(12, 24, 0x39424e, 0x232a33));
    camera.position.set(5, 2.6, 5);
    const draw = () => renderer.render(root, camera);
    // Eigene Behandlung vor der Steuerung: Links auf dem Auto malt, sonst wird gedreht
    const ray = new THREE.Raycaster();
    let painting = false;
    const hit = (e: PointerEvent): [number, number] | null => {
      const s = scene.current!, r = renderer.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      const first = s.car ? ray.intersectObject(s.car, true)[0] : undefined;
      if (!first?.uv || !first.object.userData.paint) return null;
      const wrap = (v: number) => (v >= 0 && v <= 1 ? v : v - Math.floor(v));
      return [wrap(first.uv.x) * latest.current.texture.width, wrap(first.uv.y) * latest.current.texture.height];
    };
    const down = (e: PointerEvent) => {
      if (e.button !== 0 || latest.current.orbitOnly) return;
      const p = hit(e);
      if (!p) return;
      controls.enabled = false; painting = true;
      renderer.domElement.setPointerCapture(e.pointerId);
      latest.current.onDown(p[0], p[1]);
    };
    const move = (e: PointerEvent) => { if (!painting) return; const p = hit(e); if (p) latest.current.onMove(p[0], p[1], e.shiftKey); };
    const up = () => { if (painting) { painting = false; latest.current.onUp(); } controls.enabled = true; };
    renderer.domElement.addEventListener('pointerdown', down, { capture: true });
    renderer.domElement.addEventListener('pointermove', move);
    renderer.domElement.addEventListener('pointerup', up);
    renderer.domElement.addEventListener('pointercancel', up);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.6, 0); controls.minDistance = 2.5; controls.maxDistance = 14; controls.maxPolarAngle = Math.PI * 0.52;
    controls.addEventListener('change', draw);
    controls.update();
    const paint = new THREE.MeshPhysicalMaterial({ roughness: 0.38, metalness: 0.15, clearcoat: 0.8, clearcoatRoughness: 0.2, side: THREE.DoubleSide });
    scene.current = { draw, paint, map: null, car: null, root, camera, controls };
    const size = new ResizeObserver(() => { renderer.setSize(el.clientWidth, el.clientHeight, false); camera.aspect = el.clientWidth / Math.max(1, el.clientHeight); camera.updateProjectionMatrix(); draw(); });
    size.observe(el);
    setReady((n) => n + 1);
    return () => { size.disconnect(); controls.dispose(); pmrem.dispose(); scene.current?.map?.dispose(); renderer.dispose(); renderer.domElement.remove(); scene.current = null; };
  }, []);

  useEffect(() => {
    const s = scene.current;
    if (!s) return;
    let stale = false;
    const show = (car: THREE.Group) => {
      if (stale) return;
      if (s.car) s.root.remove(s.car);
      s.car = car; s.root.add(car);
      const list: THREE.Mesh[] = [];
      if (props.model) car.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.userData.hasUv) list.push(o as THREE.Mesh); });
      setParts(list);
      s.draw();
    };
    if (props.model) loadModel(props.model.name, props.model.bytes, s.paint).then(show).catch((e) => latest.current.onError(String(e?.message ?? e)));
    else show(demoCar(s.paint));
    return () => { stale = true; };
  }, [props.model, ready]);

  useEffect(() => {
    const s = scene.current;
    if (!s) return;
    if (!s.map || s.map.image !== props.texture || s.map.userData.w !== props.texture.width) {
      s.map?.dispose();
      s.map = new THREE.CanvasTexture(props.texture);
      s.map.userData.w = props.texture.width;
      s.map.colorSpace = THREE.SRGBColorSpace; s.map.flipY = false; s.map.anisotropy = 8;
      s.map.wrapS = s.map.wrapT = THREE.RepeatWrapping;
      s.paint.map = s.map; s.paint.needsUpdate = true;
    }
    s.map.needsUpdate = true;
    s.draw();
  }, [props.texture, props.version, ready]);

  const toggle = (m: THREE.Mesh) => { const s = scene.current!; m.userData.paint = !m.userData.paint; m.material = m.userData.paint ? s.paint : (m.userData.other as THREE.Material); s.draw(); setTick((n) => n + 1); };
  const look = (p: readonly [number, number, number]) => { const s = scene.current; if (s) { s.camera.position.set(...p); s.controls.update(); s.draw(); } };
  return (
    <>
      <div className="toolbar">{(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((k) => <button key={k} onClick={() => look(VIEWS[k])}>{t(props.lang, k)}</button>)}</div>
      <div className="view3d" ref={host} onContextMenu={(e) => e.preventDefault()} />
      {parts.length > 1 && <details><summary>{t(props.lang, 'paintable')}</summary>{parts.map((m, i) => <label key={m.uuid} className="row"><input type="checkbox" checked={!!m.userData.paint} onChange={() => toggle(m)} />{m.name || `#${i + 1}`}</label>)}</details>}
    </>
  );
}
