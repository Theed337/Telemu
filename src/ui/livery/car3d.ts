/**
 * Eigenes, frei erfundenes Demo-Auto für die 3D-Ansicht. Keine Spiel-Modelle.
 * UV-Aufteilung: u = Länge (Front rechts), v = 0,1–0,9 rund um die Karosserie (Dach in der Mitte), darunter der Flügel.
 */
import * as THREE from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// x, halbe Breite, Unterkante, Schulter, Deck, Dachhalbbreite, Dachhöhe
const STATIONS = [
  [-2.3, 0.82, 0.3, 0.62, 0.66, 0.6, 0.67], [-2.1, 0.93, 0.22, 0.72, 0.78, 0.66, 0.8], [-1.6, 0.98, 0.2, 0.78, 0.86, 0.66, 0.89],
  [-1.15, 0.96, 0.2, 0.75, 0.88, 0.62, 0.95], [-0.7, 0.9, 0.2, 0.7, 0.86, 0.55, 1.2], [-0.2, 0.89, 0.2, 0.68, 0.84, 0.53, 1.28],
  [0.3, 0.89, 0.2, 0.68, 0.82, 0.52, 1.24], [0.95, 0.92, 0.2, 0.68, 0.8, 0.56, 0.86], [1.35, 0.97, 0.2, 0.72, 0.78, 0.62, 0.8],
  [1.75, 0.95, 0.2, 0.62, 0.66, 0.62, 0.68], [2.15, 0.86, 0.22, 0.46, 0.49, 0.56, 0.51], [2.35, 0.7, 0.24, 0.36, 0.38, 0.48, 0.39],
];
/** Querschnitt von rechts unten über das Dach nach links unten: [z, y] und Anteil am Umfang. */
const section = ([, w, bottom, shoulder, deck, rw, roof]: number[]): [number, number, number][] => [
  [w * 0.9, bottom, 0], [w, bottom + 0.14, 0.08], [w, shoulder, 0.2], [w * 0.86, deck, 0.29], [rw, roof, 0.4], [0, roof + 0.03, 0.5],
  [-rw, roof, 0.6], [-w * 0.86, deck, 0.71], [-w, shoulder, 0.8], [-w, bottom + 0.14, 0.92], [-w * 0.9, bottom, 1],
];

function mesh(position: number[], uv: number[], material: THREE.Material, paint: boolean, name: string) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.userData.paint = paint; m.name = name;
  return m;
}
const dark = (color: number, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness, side: THREE.DoubleSide });

/** Weiche Zwischenwerte (Catmull-Rom) zwischen den Stützpunkten. */
function smooth(list: number[][], steps: number): number[][] {
  const out: number[][] = [];
  for (let i = 0; i < list.length - 1; i++) {
    const p0 = list[Math.max(0, i - 1)], p1 = list[i], p2 = list[i + 1], p3 = list[Math.min(list.length - 1, i + 2)];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push(p1.map((v, k) => 0.5 * (2 * v + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * v + 4 * p2[k] - p3[k]) * t * t + (3 * v - p0[k] - 3 * p2[k] + p3[k]) * t * t * t)));
    }
  }
  out.push(list.at(-1)!);
  return out;
}

export function demoCar(paint: THREE.Material): THREE.Group {
  const car = new THREE.Group();
  const STEP = 4, ROUND = 3;
  const rows = smooth(STATIONS, STEP).map((st) => ({ x: st[0], pts: smooth(section(st), ROUND) }));
  const cols = rows[0].pts.length, length = STATIONS.at(-1)![0] - STATIONS[0][0];
  const position: number[] = [], uv: number[] = [], body: number[] = [], glass: number[] = [];
  for (const r of rows) for (const [z, y, t] of r.pts) {
    position.push(r.x, y, z);
    uv.push((r.x - STATIONS[0][0]) / length, 0.1 + 0.8 * Math.min(1, Math.max(0, t)));
  }
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < cols - 1; j++) {
    const station = Math.floor(i / STEP), k = Math.floor(j / ROUND);
    // Seitenscheiben in der Kabine, Front- und Heckscheibe dort, wo das Dach ansteigt
    const window = ((k === 3 || k === 6) && station >= 4 && station <= 5) || ((k === 4 || k === 5) && (station === 3 || station === 6));
    const a = i * cols + j, b = a + cols;
    (window ? glass : body).push(a, b, b + 1, a, b + 1, a + 1);
  }
  const all = new THREE.BufferGeometry();
  all.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  all.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  all.setIndex([...body, ...glass]);
  all.computeVertexNormals(); // gemeinsame Normalen, damit an den Scheiben keine Kanten entstehen
  for (const [index, material, name, paintable] of [[body, paint, 'body', true], [glass, dark(0x10151c, 0.15), 'glass', false]] as const) {
    const g = all.clone();
    g.setIndex(index);
    const m = new THREE.Mesh(g, material);
    m.name = name; m.userData.paint = paintable;
    car.add(m);
  }
  // Front und Heck schließen
  for (const s of [STATIONS[0], STATIONS.at(-1)!]) {
    const pts = section(s), p: number[] = [];
    for (let k = 1; k < pts.length - 1; k++) for (const q of [pts[0], pts[k], pts[k + 1]]) p.push(s[0], q[1], q[0]);
    car.add(mesh(p, new Array((p.length / 3) * 2).fill(0), dark(0x15181d), false, 'cap'));
  }
  for (const x of [-1.45, 1.4]) for (const side of [-1, 1]) {
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.34, 32), dark(0x0c0d0f, 0.9));
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.36, 10), dark(0x8d949e, 0.3));
    for (const w of [tyre, rim]) { w.rotation.x = Math.PI / 2; w.position.set(x, 0.37, side * 0.88); w.userData.paint = false; car.add(w); }
  }
  // Heckflügel: Oberseite bemalbar
  const wx = -2.05, wy = 1.14, half = 0.9, chord = 0.36;
  const corner = [[wx - chord / 2, half], [wx + chord / 2, half], [wx + chord / 2, -half], [wx - chord / 2, -half]];
  const at = [[0.05, 0.99], [0.45, 0.99], [0.45, 0.92], [0.05, 0.92]];
  const p: number[] = [], wingUv: number[] = [];
  for (const n of [0, 1, 2, 0, 2, 3]) { p.push(corner[n][0], wy, corner[n][1]); wingUv.push(at[n][0], at[n][1]); }
  car.add(mesh(p, wingUv, paint, true, 'wing'));
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.4, 0.05), dark(0x15181d));
    post.position.set(wx + 0.05, 0.94, side * 0.4); post.userData.paint = false;
    const end = new THREE.Mesh(new THREE.BoxGeometry(chord + 0.08, 0.24, 0.03), dark(0x15181d));
    end.position.set(wx, wy - 0.02, side * (half + 0.02)); end.userData.paint = false;
    car.add(post, end);
  }
  return car;
}

const NOT_PAINT = /glass|window|scheibe|tyre|tire|reifen|wheel|rim|felge|interior|cockpit|driver/i;

/** Vom Benutzer gewähltes Modell (GLB, eingebettetes GLTF oder OBJ) laden, auf gleiche Größe bringen. */
export async function loadModel(name: string, bytes: Uint8Array, paint: THREE.Material): Promise<THREE.Group> {
  const obj = name.toLowerCase().endsWith('.obj');
  const data = new Uint8Array(bytes).buffer;
  const root: THREE.Object3D = obj ? new OBJLoader().parse(new TextDecoder().decode(data))
    : (await new GLTFLoader().parseAsync(data, '')).scene;
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const uv = m.geometry.getAttribute('uv');
    // OBJ zählt v von unten, die Vorlage von oben
    if (obj && uv) for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    const label = `${m.name} ${(m.material as THREE.Material).name ?? ''}`;
    m.userData.paint = !!uv && !NOT_PAINT.test(label);
    m.userData.hasUv = !!uv;
    m.userData.other = dark(0x30343a);
    m.material = m.userData.paint ? paint : m.userData.other;
  });
  const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  if (!size.length()) throw new Error('3D-Datei enthält keine Flächen');
  const group = new THREE.Group();
  root.position.sub(new THREE.Vector3(mid.x, box.min.y, mid.z));
  group.add(root);
  group.scale.setScalar(4.6 / Math.max(size.x, size.z));
  if (size.z > size.x) group.rotation.y = Math.PI / 2;
  return group;
}
