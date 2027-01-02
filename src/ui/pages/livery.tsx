/** Lackierungs-Editor: Teile links, Auto in der Mitte, Werkzeuge in Reitern rechts, Speichern unten. */
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { t } from '../i18n';
import { call, type PageProps } from '../bridge';
import { encodeTga } from '../../core/livery/tga';
import { angleTo, handleAt, inside, local } from '../../core/livery/hit';
import { twins } from '../../core/livery/parts';
import { hexToHsv, hsvToHex, type Hsv } from '../../core/livery/color';
import { SHAPES, FONTS, REGION_COLORS, canvasOf, loadImage, loadTemplate, outlineOf, partAt, render, tgaCanvas, type Design, type Element, type Target, type Template } from '../livery/design';
import { FILL_PATTERNS, fillPattern, type Fill } from '../livery/patterns';
import { keptRef, useKept } from '../keep';

type Tab = 'color' | 'material' | 'pattern' | 'images' | 'sponsors' | 'paint' | 'presets';
const TABS: [Tab, string][] = [['color', '🎨'], ['material', '✨'], ['pattern', '▦'], ['images', '🖼'], ['sponsors', '🏷'], ['paint', '🖌'], ['presets', '☆']];
type Sym = 'off' | 'h' | 'v';
interface Drag { mode: 'move' | 'brush' | 'rotate' | 'scale'; ids: number[]; dx: number; dy: number; last: [number, number] }
const QUICK = ['#ffffff', '#c9ced6', '#8b929c', '#4b515a', '#1f2328', '#000000', '#e10600', '#a5101c', '#ff6a13', '#ffb000', '#ffe600', '#b7e600', '#22c55e', '#00843d', '#00bfae', '#00a3e0', '#0057b8', '#0b1f4d', '#6d28d9', '#c026d3', '#ff4fa3', '#8b5a2b', '#c2a366', '#d4af37'];
/** Fertige Farbzusammenstellungen: Grundfarbe, Muster, Musterfarbe, Größe (Anteil der Vorlage), Winkel */
const PRESETS: [string, string, Fill['pattern'], string, number, number][] = [
  ['Nacht', '#14111f', 'splinter', '#00e5d0', 0.22, 0], ['Classic', '#f2f2f2', 'stripes', '#0057b8', 0.16, 90],
  ['Retro', '#9fd4ee', 'pinstripe', '#ff6a13', 0.2, 90], ['Carbon', '#17181b', 'carbon', '#4b515a', 0.04, 45],
  ['Sunset', '#3b0764', 'fade', '#ff6a13', 0.25, 90], ['Tarn', '#3f4d2a', 'camo', '#1f2a14', 0.2, 0],
  ['Neon', '#000000', 'topo', '#b7e600', 0.28, 0], ['Zielflagge', '#e10600', 'checker', '#ffffff', 0.08, 0],
  ['Eis', '#e8f4fb', 'hex', '#00a3e0', 0.07, 0], ['Gold', '#0b0b0d', 'diamonds', '#d4af37', 0.05, 0],
];
/** Selbst erfundene Beispiel-Sponsoren (keine echten Marken). */
const SPONSORS = [['NORDWERK', '#ffffff', 'Arial Black'], ['VOLTARA', '#ffd400', 'Impact'], ['KESTREL OIL', '#ff5a36', 'Bahnschrift'], ['BLAUPUNKTUM', '#4ea1ff', 'Georgia']] as const;
const storedLogos = (): string[] => { try { return JSON.parse(localStorage.getItem('logos') ?? '[]') as string[]; } catch { return []; } };
const empty: Design = { size: 2048, base: '#1b2a41', elements: [] };

interface Saved { id: string; name: string; thumb: string; active: boolean }

export function Livery({ lang, state }: PageProps) {
  const [saved, setSaved] = useState<Saved[]>([]);
  const [current, setCurrent] = useKept('lv_current', '');
  const [title, setTitle] = useKept('lv_title', '');
  const [toRemove, setToRemove] = useState('');
  const [liveGame, setLiveGame] = useKept('lv_liveGame', false);
  const drafts = keptRef<Record<string, Design>>('lv_drafts', {});
  const stored = keptRef('lv_stored', ''); // zuletzt gespeicherter Stand der gewählten Lackierung
  const inGame = keptRef('lv_inGame', ''); // Stand, der zuletzt ins Spiel geschrieben wurde
  const [files, setFiles] = useState<string[]>([]);
  const [template, setTemplate] = useKept<Template | null>('lv_template', null);
  const [regionBase, setRegionBase] = useKept<HTMLCanvasElement | null>('lv_regionBase', null);
  const [design, setDesign] = useKept<Design>('lv_design', empty);
  const [history, setHistory] = useKept<Design[]>('lv_history', []);
  const [selected, setSelected] = useKept('lv_selected', 0);
  const [tab, setTab] = useKept<Tab>('lv_tab', 'color');
  const [sel, setSel] = useKept<number[]>('lv_sel', []); // ausgewählte Teile, leer = ganzes Auto
  const [both, setBoth] = useKept('lv_both', true);
  const [paintOn, setPaintOn] = useKept<Target>('lv_paintOn', 'paint');
  const [picking, setPicking] = useState(false);
  const [help, setHelp] = useState(false);
  const [library, setLibrary] = useState(false);
  const [patColor, setPatColor] = useKept('lv_patColor', '#ffffff');
  const target: Target = tab === 'material' ? 'region' : tab === 'paint' ? paintOn : 'paint';
  const [wire, setWire] = useKept('lv_wire', true);
  const [logos, setLogos] = useState(storedLogos);
  const [busy, setBusy] = useState(false);
  const [color, setColor] = useKept('lv_color', '#e8222a');
  const [brush, setBrush] = useKept('lv_brush', 40);
  const [msg, setMsg] = useState('');
  const view = useRef<HTMLCanvasElement>(null);
  const drag = useRef<Drag | null>(null);
  const [future, setFuture] = useKept<Design[]>('lv_future', []);
  const [zoom, setZoom] = useKept('lv_zoom', 1);
  const [sym, setSym] = useKept<Sym>('lv_sym', 'off');
  const width = template?.width ?? design.size, height = template?.height ?? design.size;

  // Vorschau in halber Auflösung, erst beim Hineinzoomen in voller: so bleibt das Malen flüssig
  const shrink = zoom > 2 ? 1 : Math.min(1, 2048 / Math.max(width, height));
  useEffect(() => { void call<string[]>('liveryTemplates').then(setFiles); if (template) void list(); }, []);
  const twin = useMemo(() => (template?.parts ? twins(template.parts) : {}), [template]);
  const outline = useMemo(() => (template?.parts && sel.length ? outlineOf(template, sel) : null), [template, sel]);
  /** Zeilen der Teile-Liste: mit „beide Seiten gleich“ stehen Gegenstücke zusammen. */
  const groups = useMemo(() => {
    const seen = new Set<number>(), out: number[][] = [];
    for (const p of template?.parts?.parts ?? []) {
      if (seen.has(p.id)) continue;
      const other = both ? twin[p.id] : 0, group = other ? [p.id, other] : [p.id];
      group.forEach((id) => seen.add(id)); out.push(group);
    }
    return out;
  }, [template, twin, both]);
  useEffect(() => { document.querySelector('.ed-parts>.sel')?.scrollIntoView({ block: 'nearest' }); }, [sel]);
  const choose = (id: number, add: boolean) => {
    if (!id) { setSel([]); return; }
    const group = both && twin[id] ? [id, twin[id]] : [id];
    setSel(!add ? group : sel.includes(id) ? sel.filter((x) => !group.includes(x)) : [...sel, ...group]);
  };
  /** Größe eines Bildschirmpixels in Vorlagen-Pixeln (für Griffe in passender Größe) */
  const unit = () => { const w = view.current?.clientWidth; return w ? width / w : 3; };
  useEffect(() => {
    if (!view.current) return;
    const handles = design.elements.find((e) => e.id === selected && e.target === target && !e.hidden && !e.locked);
    render(view.current, design, template, regionBase, target, { wire, outline, handles, unit: unit() });
  }, [design, template, regionBase, target, width, height, shrink, wire, outline, selected, zoom]);
  const remember = () => { setHistory((h) => [...h.slice(-79), design]); setFuture([]); };
  const change = (next: Design, keep = true) => { if (keep) remember(); setDesign(next); };
  const undo = () => { const last = history.at(-1); if (last) { setFuture([design, ...future]); setDesign(last); setHistory(history.slice(0, -1)); } };
  const redo = () => { const next = future[0]; if (next) { setHistory([...history, design]); setDesign(next); setFuture(future.slice(1)); } };
  const el = design.elements.find((e) => e.id === selected);
  const patch = (p: Partial<Element>, remember = true) => change({ ...design, elements: design.elements.map((e) => (e.id === selected ? { ...e, ...p } : e)) }, remember);
  const nextId = () => design.elements.reduce((m, e) => Math.max(m, e.id), 0) + 1;
  const make = (kind: Element['kind'], extra: Partial<Element> = {}): Element =>
    ({ id: nextId(), target, kind, x: width / 2, y: height / 2, w: width / 4, h: height / 12, rot: 0, color, opacity: 1, ...extra });
  const add = (...list: Element[]) => { change({ ...design, elements: [...design.elements, ...list.map((e, i) => ({ ...e, id: nextId() + i }))] }); setSelected(nextId() + list.length - 1); };

  const addImage = async (src: string) => {
    const img = await loadImage(src);
    const w = width / 8;
    add(make('image', { src, w, h: w * (img.height / img.width) }));
  };
  /** Gegenstück für den Spiegelmodus. Text und Bilder werden verschoben, aber nicht seitenverkehrt. */
  const mirrored = (e: Element, axis: 'h' | 'v'): Element => {
    if (e.kind === 'brush') return { ...e, points: e.points!.map(([x, y]) => (axis === 'h' ? [width - x, y] : [x, height - y]) as [number, number]) };
    const flip = e.kind === 'shape' || e.kind === 'pattern';
    return { ...e, x: axis === 'h' ? width - e.x : e.x, y: axis === 'v' ? height - e.y : e.y, rot: -e.rot, ...(flip ? (axis === 'h' ? { flipX: !e.flipX } : { flipY: !e.flipY }) : {}), clip: undefined };
  };
  const place = (e: Element) => (sym === 'off' ? add(e) : add(e, mirrored(e, sym)));
  const removeEl = (id: number) => { change({ ...design, elements: design.elements.filter((e) => e.id !== id) }); if (id === selected) setSelected(0); };
  const duplicate = (e: Element) => add({ ...e, x: e.x + width / 40, y: e.y + height / 40, locked: false });
  const order = (id: number, step: number) => {
    const list = [...design.elements], i = list.findIndex((e) => e.id === id), j = i + step;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    change({ ...design, elements: list });
  };
  const setFlag = (id: number, p: Partial<Element>) => change({ ...design, elements: design.elements.map((e) => (e.id === id ? { ...e, ...p } : e)) });
  /** Farbe auf die Auswahl anwenden; ohne Auswahl auf das ganze Auto. */
  const paint = (c: string, keep = true) => {
    setColor(c);
    if (tab !== 'color') return;
    if (!sel.length) { change({ ...design, base: c }, keep); return; }
    change({ ...design, parts: { ...design.parts, ...Object.fromEntries(sel.map((id) => [id, c])) } }, keep);
  };
  const clearColor = () => { const parts = { ...design.parts }; sel.forEach((id) => delete parts[id]); change({ ...design, parts }); };
  const material = (value: string) => {
    const ids = sel.length ? sel : (template?.parts?.parts.map((p) => p.id) ?? []);
    const materials = { ...design.materials };
    ids.forEach((id) => { if (value === '#000000') delete materials[id]; else materials[id] = value; });
    change({ ...design, materials });
  };
  const keys = sel.length ? sel : [0];
  const fill = design.fills?.[keys[0]];
  const setFill = (p: Partial<Fill>, keep = true) => {
    const next: Fill = { pattern: 'stripes', color: patColor, scale: width / 16, angle: 0, ...fill, ...p };
    const fills = { ...design.fills };
    // „Keins“ für einzelne Teile nimmt auch das Muster des ganzen Autos von dort weg
    for (const id of keys) if (next.pattern === 'none' && !id) delete fills[id]; else fills[id] = next;
    // neues Muster fürs ganze Auto ersetzt die Muster einzelner Teile
    if (!sel.length && p.pattern) for (const id of Object.keys(fills)) if (Number(id)) delete fills[Number(id)];
    change({ ...design, fills }, keep);
  };
  const applyPreset = ([, base, pattern, c, size, angle]: (typeof PRESETS)[number]) => {
    setColor(base); setPatColor(c);
    change({ ...design, base, parts: {}, fills: { 0: { pattern, color: c, scale: size * width, angle } } });
  };
  const reset = () => { change({ ...empty, align: design.align }); setSelected(0); setSel([]); };
  const guard = (work: () => Promise<void>) => work().catch((e) => { const m = String(e?.message ?? e), k = /err_\w+/.exec(m)?.[0]; setMsg(k ? t(lang, k) : m); });
  /** Anderer Inhalt: nichts darf die bisher gewählte Lackierung überschreiben. */
  const detach = () => { setCurrent(''); setTitle(''); setLiveGame(false); inGame.current = ''; };
  const load = async (name: string, bytes: Uint8Array) => {
    setBusy(true); setSel([]); setMsg('');
    await new Promise((ok) => setTimeout(ok, 50)); // erst den Hinweis zeichnen lassen
    try {
      const next = await loadTemplate(name, bytes);
      setTemplate(next);
    } finally { setBusy(false); }
  };
  const list = (name = template?.name) => call<Saved[]>('liveryList', name ?? '').then(setSaved);
  const openTemplate = (name: string) => guard(async () => {
    const bytes = await call<Uint8Array>('liveryRead', name);
    setLiveGame(false); inGame.current = ''; // sonst würde das Öffnen die Lackierung im Spiel überschreiben
    // Entwurf je Auto merken, damit beim Wechseln nichts verloren geht
    if (template) drafts.current[template.name] = design;
    await load(name, bytes);
    setDesign(drafts.current[name] ?? empty); setHistory([]); setFuture([]); setSelected(0); setCurrent(''); setTitle('');
    await list(name);
  });
  const thumbnail = () => {
    const full = canvasOf(width, height);
    render(full, design, template, regionBase, 'paint', { wire: false });
    const small = canvasOf(192, 192);
    small.getContext('2d')!.drawImage(full, 0, 0, 192, 192);
    return small.toDataURL('image/jpeg', 0.75);
  };
  const store = (asNew: boolean) => guard(async () => {
    const name = (asNew || !current ? '' : title) || title || `${t(lang, 'livery1')} ${saved.length + 1}`;
    const id = await call<string>('liveryStore', { id: asNew ? '' : current, name: asNew && saved.some((x) => x.name === name) ? `${name} (2)` : name, template: template?.name ?? '', thumb: thumbnail(), design: JSON.stringify(design), inGame: inGame.current === JSON.stringify(design) });
    stored.current = JSON.stringify(design);
    setCurrent(id); await list();
  });
  const loadSaved = (entry: Saved) => guard(async () => {
    const json = await call<string | null>('liveryLoad', entry.id);
    if (!json) return;
    const next = JSON.parse(json) as Design;
    await Promise.all(next.elements.filter((e) => e.src?.startsWith('data:image/')).map((e) => loadImage(e.src!)));
    change(next); stored.current = json; setSelected(0); setCurrent(entry.id); setTitle(entry.name);
  });
  const remove = (id: string) => guard(async () => {
    if (toRemove !== id) { setToRemove(id); return; } // zweiter Klick löscht
    await call('liveryDelete', id); setToRemove(''); if (current === id) setCurrent(''); await list();
  });
  const openFile = (kind: 'template' | 'logo' | 'region' | 'project') => guard(async () => {
    const f = await call<{ name: string; bytes: Uint8Array } | null>('liveryOpen', kind);
    if (!f) return;
    if (kind === 'template') { detach(); await load(f.name, f.bytes); }
    else if (kind === 'region') {
      if (f.name.toLowerCase().endsWith('.tga')) setRegionBase(tgaCanvas(f.bytes));
      else { const t2 = await loadTemplate(f.name, f.bytes); const c = canvasOf(t2.width, t2.height); t2.layers.forEach((l) => c.getContext('2d')!.drawImage(l.canvas, 0, 0)); setRegionBase(c); }
    } else if (kind === 'logo') {
      let src: string;
      if (f.name.toLowerCase().endsWith('.tga')) src = tgaCanvas(f.bytes).toDataURL();
      else src = await new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.readAsDataURL(new Blob([new Uint8Array(f.bytes)], { type: f.name.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg' })); });
      await addImage(src);
      const next = [src, ...logos.filter((x) => x !== src)].slice(0, 12);
      setLogos(next);
      try { localStorage.setItem('logos', JSON.stringify(next)); } catch { /* Speicher voll: Logo bleibt nur für diese Sitzung */ }
    } else {
      const saved = JSON.parse(new TextDecoder().decode(f.bytes)) as Design;
      if (!Array.isArray(saved.elements)) throw new Error(t(lang, 'badProject'));
      await Promise.all(saved.elements.filter((e) => e.src?.startsWith('data:image/')).map((e) => loadImage(e.src!)));
      detach(); change(saved); setSelected(0);
      if (saved.template && saved.template !== template?.name && files.includes(saved.template)) await load(saved.template, await call<Uint8Array>('liveryRead', saved.template));
    }
  });

  const point = (e: PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * width, ((e.clientY - r.top) / r.height) * height];
  };
  const startStroke = (x: number, y: number) => {
    const stroke = make('brush', { x: 0, y: 0, w: brush, points: [[x, y]] });
    const list = sym === 'off' ? [stroke] : [stroke, mirrored(stroke, sym)];
    const ids = list.map((_, i) => nextId() + i);
    drag.current = { mode: 'brush', ids, dx: 0, dy: 0, last: [x, y] };
    setDesign((now) => ({ ...now, elements: [...now.elements, ...list.map((e, i) => ({ ...e, id: ids[i] }))] }));
    setSelected(ids[0]);
  };
  const pickColor = (x: number, y: number) => {
    const c = canvasOf(width, height);
    render(c, design, template, regionBase, target, null);
    const d = c.getContext('2d')!.getImageData(Math.max(0, Math.min(width - 1, x)), Math.max(0, Math.min(height - 1, y)), 1, 1).data;
    setColor('#' + [0, 1, 2].map((i) => d[i].toString(16).padStart(2, '0')).join(''));
  };
  const down = (x: number, y: number, add: boolean) => {
    if (picking) { pickColor(x, y); setPicking(false); return; }
    const chosen = design.elements.find((e) => e.id === selected && e.target === target && !e.hidden && !e.locked);
    const handle = chosen && chosen.kind !== 'brush' ? handleAt(chosen, x, y, unit() * 14, unit() * 9) : null;
    if (chosen && handle) { remember(); drag.current = { mode: handle, ids: [chosen.id], dx: 0, dy: 0, last: [x, y] }; return; }
    if (tab === 'paint') { remember(); startStroke(x, y); return; }
    const hit = [...design.elements].reverse().find((e) => e.target === target && !e.hidden && !e.locked && e.kind !== 'brush' && e.kind !== 'pattern'
      && inside(e, x, y) && (!e.clip || !template || partAt(template, x, y) === e.clip));
    setSelected(hit?.id ?? 0);
    if (hit) { remember(); drag.current = { mode: 'move', ids: [hit.id], dx: x - hit.x, dy: y - hit.y, last: [x, y] }; return; }
    choose(template ? partAt(template, x, y) : 0, add);
  };
  const move = (x: number, y: number, shift: boolean) => {
    const d = drag.current;
    if (!d) return;
    if (d.mode === 'brush') {
      d.last = [x, y];
    }
    setDesign((now) => ({ ...now, elements: now.elements.map((e) => {
      const i = d.ids.indexOf(e.id);
      if (i < 0) return e;
      if (d.mode === 'brush') {
        const p: [number, number] = i === 0 || sym === 'off' ? [x, y] : sym === 'h' ? [width - x, y] : [x, height - y];
        return { ...e, points: [...e.points!, p] };
      }
      if (d.mode === 'rotate') return { ...e, rot: angleTo(e, x, y, shift) };
      if (d.mode === 'scale') {
        const [lx, ly] = local(e, x, y), w = Math.max(10, Math.abs(lx) * 2), h = Math.max(10, Math.abs(ly) * 2);
        // Bilder behalten ihr Seitenverhältnis, außer mit Umschalt
        return { ...e, w, h: e.kind === 'image' && !shift ? w * (e.h / e.w) : h };
      }
      return { ...e, x: x - d.dx, y: y - d.dy };
    }) }));
  };
  const up = () => { drag.current = null; };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (/^(INPUT|SELECT|TEXTAREA)$/.test((e.target as HTMLElement).tagName)) return;
      const k = e.key.toLowerCase();
      if (e.ctrlKey && k === 'z') { e.preventDefault(); undo(); return; }
      if (e.ctrlKey && k === 'y') { e.preventDefault(); redo(); return; }
      if (!el) return;
      const step = e.shiftKey ? 20 : 2;
      const arrows: Record<string, [number, number]> = { arrowleft: [-step, 0], arrowright: [step, 0], arrowup: [0, -step], arrowdown: [0, step] };
      if (e.ctrlKey && k === 'd') { e.preventDefault(); duplicate(el); }
      else if (k === 'delete') removeEl(el.id);
      else if (arrows[k]) { e.preventDefault(); patch({ x: el.x + arrows[k][0], y: el.y + arrows[k][1] }); }
      else if (k === 'r') patch({ rot: el.rot + (e.shiftKey ? -15 : 15) });
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  const [irCars, setIrCars] = useState<string[]>([]);
  const [irCar, setIrCar] = useState('');
  const [irId, setIrId] = useState(state.settings.iracingId);
  useEffect(() => { void call<string[]>('iracingCars').then(setIrCars); }, []);
  const exportIracing = () => guard(async () => {
    const c = canvasOf(width, height);
    render(c, design, template, regionBase, 'paint', null);
    void call('setSettings', { iracingId: irId });
    setMsg(t(lang, 'exported', [await call<string>('iracingExport', encodeTga(c.getContext('2d')!.getImageData(0, 0, width, height)), irCar, irId)]));
  });
  const exportAll = (toGame: boolean, auto = false) => guard(async () => {
    const tga = (which: Target) => {
      const c = canvasOf(width, height);
      render(c, design, template, regionBase, which, null);
      return encodeTga(c.getContext('2d')!.getImageData(0, 0, width, height));
    };
    // Material-Karte nur mitschreiben, wenn sie bearbeitet wurde
    const region = regionBase || template?.region || design.materials || design.elements.some((e) => e.target === 'region') ? tga('region') : null;
    const where = await call<string>('liveryExport', tga('paint'), region, toGame, stored.current === JSON.stringify(design) ? current : '', auto);
    if (where && toGame) inGame.current = JSON.stringify(design);
    if (where) setMsg(t(lang, auto ? 'liveSaved' : 'exported', [where]));
    else if (auto) { setLiveGame(false); setMsg(t(lang, 'noGameDir')); }
    if (where && toGame) await list();
  });

  // Live ins Spiel: kurz nach der letzten Änderung speichern, in LMU reicht dann RELOAD
  useEffect(() => {
    if (!liveGame || !template) return;
    const timer = setTimeout(() => void exportAll(true, true), 1500);
    return () => clearTimeout(timer);
  }, [liveGame, design, template, regionBase]);

  const num = (k: 'x' | 'y' | 'w' | 'h' | 'rot', label: string) => (
    <label key={k}>{label}<input type="number" value={Math.round(el![k])} onChange={(e) => patch({ [k]: Number(e.target.value) })} /></label>
  );
  const hsv = hexToHsv(color);
  const setHsv = (i: number, v: number) => { const next = [...hsv] as Hsv; next[i] = v; paint(hsvToHex(next), false); };
  const wheel = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2;
    paint(hsvToHex([((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360, Math.min(1, Math.hypot(dx, dy) / (r.width / 2)), hsv[2] < 0.15 ? 1 : hsv[2]]), false);
  };
  const selName = !sel.length ? t(lang, 'wholeCar') : sel.length === 1 ? t(lang, 'partNo', [String(sel[0])]) : t(lang, 'partsChosen', [String(sel.length)]);
  const swatch = (id: number) => (target === 'region' ? design.materials?.[id] ?? '#000000' : design.parts?.[id] ?? design.base);
  const saveNow = () => store(!current);

  return (
    <div className="ed">
      <aside className="ed-left">
        <small className="ed-cap">{t(lang, 'carTemplate')}</small>
        <select value={template?.name ?? ''} onChange={(e) => e.target.value && openTemplate(e.target.value)}>
          <option value="">{t(lang, files.length ? 'pickTemplate' : 'noTemplates')}</option>
          {template && !files.includes(template.name) && <option value={template.name}>{template.name}</option>}
          {files.map((f) => <option key={f} value={f}>{f.replace(/^.*[\\/]/, '').replace(/\.\w+$/, '').replace(/^Template_/i, '').replace(/_/g, ' ')}</option>)}
        </select>
        <button onClick={() => openFile('template')}>{t(lang, 'openTemplate')}</button>
        {template?.parts && <>
          <small>{t(lang, 'partsFound', [String(template.parts.parts.length)])}</small>
          <small className="ed-cap">{t(lang, 'partsTitle')}</small>
          <small>{t(lang, 'partsHelp')}</small>
          <label className="row"><input type="checkbox" checked={both} onChange={(e) => { setBoth(e.target.checked); setSel([]); }} />{t(lang, 'bothSides')}</label>
          <label className="row"><input type="checkbox" checked={design.align !== false} onChange={(e) => change({ ...design, align: e.target.checked })} />{t(lang, 'alignEdges')}</label>
          <div className="ed-parts">
            <div className={sel.length ? '' : 'sel'} onClick={() => setSel([])}><i style={{ background: design.base }} />{t(lang, 'wholeCar')}</div>
            {groups.map((g) => (
              <div key={g[0]} className={sel.includes(g[0]) ? 'sel' : ''} onClick={(e) => choose(g[0], e.ctrlKey)}>
                <i style={{ background: swatch(g[0]) }} />{t(lang, 'part', [g.join(' + ')])}
              </div>
            ))}
          </div>
        </>}
        {!!template?.layers.length && <details><summary>{t(lang, 'layers')}</summary>
          {template.layers.map((l, i) => (
            <label key={i} className="row"><input type="checkbox" checked={l.show} onChange={(e) => setTemplate({ ...template, layers: template.layers.map((x, k) => (k === i ? { ...x, show: e.target.checked } : x)) })} />{l.name}{l.guide ? ` (${t(lang, 'guideOnly')})` : ''}</label>
          ))}
          {!!template.skipped.length && <small>{t(lang, 'skippedLayers', [[...new Set(template.skipped)].join(', ')])}</small>}
        </details>}
        {template?.wire && <label className="row"><input type="checkbox" checked={wire} onChange={(e) => setWire(e.target.checked)} />{t(lang, 'wireShow')}</label>}
      </aside>

      <section className="ed-stage">
        {template && <button className={'ed-live' + (liveGame ? ' on' : '')} title={t(lang, 'liveHint')} aria-pressed={liveGame} onClick={() => setLiveGame(!liveGame)}>
          <i />{t(lang, 'liveGame')}: {t(lang, liveGame ? 'liveOn' : 'liveOff')}
        </button>}
        {liveGame && template && <small className="ed-livehint">{t(lang, 'liveHint')}</small>}
        <button className="ed-help" onClick={() => setHelp(!help)}>ⓘ {t(lang, 'howTo')}</button>
        {help && <div className="ed-pop">
          <ol>{['how1', 'how2', 'how3', 'how4'].map((k) => <li key={k}>{t(lang, k)}</li>)}</ol>
          <small>{t(lang, 'help2d')}</small>
          <button onClick={() => setHelp(false)}>{t(lang, 'close')}</button>
        </div>}
        {library && <div className="ed-pop ed-lib">
          <b>{t(lang, 'myLiveries')}</b>
          {!saved.length && <small>{t(lang, 'noSaved')}</small>}
          <div className="ed-saved">{saved.map((x) => (
            <div key={x.id} className={'entry' + (x.id === current ? ' sel' : '')}>
              <img src={x.thumb} alt="" onClick={() => { void loadSaved(x); setLibrary(false); }} />
              <span>{x.name}{x.active && <i>{t(lang, 'activeInGame')}</i>}</span>
              <button className="danger" onClick={() => remove(x.id)}>{toRemove === x.id ? t(lang, 'delete') + '?' : '✕'}</button>
            </div>
          ))}</div>
          <div>
            <button onClick={() => { void openFile('project'); setLibrary(false); }}>{t(lang, 'openProject')}</button>
            <button onClick={() => setLibrary(false)}>{t(lang, 'close')}</button>
          </div>
        </div>}
        <div className="lv-stage" onWheel={(e) => { if (e.ctrlKey) setZoom((z) => Math.min(6, Math.max(1, z - Math.sign(e.deltaY) * 0.25))); }}>
          {!template && !busy && <p className="ed-empty">{t(lang, 'pickFirst')}</p>}
          <canvas ref={view} width={Math.round(width * shrink)} height={Math.round(height * shrink)} className={picking ? 'picking' : ''} style={{ width: zoom === 1 ? 'min(100%, calc(100vh - 300px))' : `${zoom * 100}%`, display: template ? 'block' : 'none' }}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); down(...point(e), e.ctrlKey); }} onPointerMove={(e) => move(...point(e), e.shiftKey)} onPointerUp={up} />
        </div>
        <div className="ed-zoom">
          <button onClick={() => setZoom((z) => Math.max(1, z - 0.5))}>−</button><span>{Math.round(zoom * 100)} %</span>
          <button onClick={() => setZoom((z) => Math.min(6, z + 0.5))}>+</button><button onClick={() => setZoom(1)}>{t(lang, 'fit')}</button>
        </div>
      </section>

      <aside className="ed-right">
        <div className="ed-head">
          <b>{selName}</b>
          <button onClick={undo} disabled={!history.length} title={t(lang, 'undo')}>↶</button>
          <button onClick={redo} disabled={!future.length} title={t(lang, 'redo')}>↷</button>
          <button onClick={reset} title={t(lang, 'resetAll')}>{t(lang, 'reset')}</button>
        </div>
        <div className="ed-tabs">{TABS.map(([k, icon]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); setSelected(0); setPicking(false); }}><span>{icon}</span>{t(lang, 'tab_' + k)}</button>)}</div>
        <div className="ed-body">
          {tab === 'color' && <>
            <small className="ed-cap">{t(lang, 'quick')}</small>
            <div className="ed-quick">{QUICK.map((c) => <button key={c} style={{ background: c }} title={c} onClick={() => paint(c)} />)}</div>
            <div className="ed-wheel" onPointerDown={(e) => { remember(); e.currentTarget.setPointerCapture(e.pointerId); wheel(e); }} onPointerMove={(e) => { if (e.buttons) wheel(e); }}>
              <i style={{ left: `${50 + Math.sin((hsv[0] * Math.PI) / 180) * hsv[1] * 50}%`, top: `${50 - Math.cos((hsv[0] * Math.PI) / 180) * hsv[1] * 50}%` }} />
            </div>
            {(['hue', 'sat', 'val'] as const).map((k, i) => (
              <label key={k}>{t(lang, k)}<input type="range" min="0" max={i ? 1 : 359} step={i ? 0.01 : 1} value={hsv[i]} onPointerDown={remember} onChange={(e) => setHsv(i, Number(e.target.value))} /></label>
            ))}
            <div className="ed-hex">
              <i style={{ background: color }} />
              <input key={color} defaultValue={color.toUpperCase()} onChange={(e) => { if (/^#[0-9a-f]{6}$/i.test(e.target.value)) paint(e.target.value.toLowerCase()); }} />
              <button className={picking ? 'primary' : ''} onClick={() => setPicking(!picking)}>{t(lang, 'toolPick')}</button>
            </div>
            {!!sel.length && <button onClick={clearColor}>{t(lang, 'clearSel')}</button>}
          </>}

          {tab === 'material' && <>
            <small>{t(lang, 'materialHint')}</small>
            {REGION_COLORS.map(([v, k]) => <button key={v} className={'ed-mat' + (sel.length && (design.materials?.[sel[0]] ?? '#000000') === v ? ' on' : '')} onClick={() => material(v)}><i style={{ background: v }} />{t(lang, k)}</button>)}
            <button onClick={() => openFile('region')}>{t(lang, 'loadRegion')}</button>
          </>}

          {tab === 'pattern' && <>
            <div className="ed-grid">{FILL_PATTERNS.map((p) => (
              <button key={p} className={(fill?.pattern ?? 'none') === p ? 'on' : ''} onClick={() => setFill({ pattern: p })}>
                <Thumb pattern={p} />{t(lang, 'fp_' + p)}
              </button>
            ))}</div>
            {fill && fill.pattern !== 'none' && <>
              <label className="row">{t(lang, 'color2')}<input type="color" value={fill.color} onChange={(e) => { setPatColor(e.target.value); setFill({ color: e.target.value }, false); }} /></label>
              <label>{t(lang, 'patternSize')}<input type="range" min={width / 128} max={width / 2} value={fill.scale} onPointerDown={remember} onChange={(e) => setFill({ scale: Number(e.target.value) }, false)} /></label>
              <label>{t(lang, 'rotation')}<input type="range" min="-180" max="180" step="5" value={fill.angle} onPointerDown={remember} onChange={(e) => setFill({ angle: Number(e.target.value) }, false)} /></label>
            </>}
          </>}

          {tab === 'images' && <>
            <button className="primary" onClick={() => openFile('logo')}>{t(lang, 'ownLogo')}</button>
            <div className="logos">{logos.map((src, i) => <img key={i} src={src} alt="" onClick={() => guard(() => addImage(src))} />)}</div>
            <label className="row">{t(lang, 'color')}<input type="color" value={color} onChange={(e) => setColor(e.target.value)} /></label>
            <div>
              <button onClick={() => place(make('text', { text: '42', w: width / 5, h: height / 8 }))}>{t(lang, 'number')}</button>
              <button onClick={() => place(make('rect'))}>{t(lang, 'shapeRect')}</button>
              <button onClick={() => place(make('ellipse', { w: width / 8, h: width / 8 }))}>{t(lang, 'shapeEllipse')}</button>
              <button onClick={() => add(make('rect', { w: width / 25, h: height, x: width / 2 - width / 30 }), make('rect', { w: width / 25, h: height, x: width / 2 + width / 30 }))}>{t(lang, 'stripes')}</button>
              {SHAPES.map((sh) => <button key={sh} onClick={() => place(make('shape', { shape: sh, w: width / 8, h: width / 8 }))}>{t(lang, 'sh_' + sh)}</button>)}
            </div>
          </>}

          {tab === 'sponsors' && <>
            {SPONSORS.map(([name, c, font]) => <button key={name} className="ed-sponsor" style={{ fontFamily: font, color: c }} onClick={() => place(make('text', { text: name, color: c, font, w: width / 6, h: height / 30 }))}>{name}</button>)}
            <button onClick={() => openFile('logo')}>{t(lang, 'ownLogo')}</button>
            <small>{t(lang, 'liveryNote')}</small>
          </>}

          {tab === 'paint' && <>
            <div>{(['paint', 'region'] as const).map((k) => <button key={k} className={paintOn === k ? 'primary' : ''} onClick={() => { setPaintOn(k); if (k === 'region') setColor('#ffffff'); }}>{t(lang, 'lv_' + k)}</button>)}</div>
            <label>{t(lang, 'brushSize')}<input type="range" min="4" max="300" value={brush} onChange={(e) => setBrush(Number(e.target.value))} /></label>
            {paintOn === 'paint'
              ? <><div className="ed-quick">{QUICK.map((c) => <button key={c} className={c === color ? 'on' : ''} style={{ background: c }} title={c} onClick={() => setColor(c)} />)}</div>
                  <label className="row">{t(lang, 'color')}<input type="color" value={color} onChange={(e) => setColor(e.target.value)} /></label></>
              : <select value={color} onChange={(e) => setColor(e.target.value)}>{REGION_COLORS.map(([v, k]) => <option key={v} value={v}>{t(lang, k)}</option>)}</select>}
            <label>{t(lang, 'symmetry')}<select value={sym} onChange={(e) => setSym(e.target.value as Sym)}>{(['off', 'h', 'v'] as const).map((k) => <option key={k} value={k}>{t(lang, 'sym_' + k)}</option>)}</select></label>
            <button className={picking ? 'primary' : ''} onClick={() => setPicking(!picking)}>{t(lang, 'toolPick')}</button>
          </>}

          {tab === 'presets' && <div className="ed-grid">{PRESETS.map((p) => (
            <button key={p[0]} onClick={() => applyPreset(p)}><Thumb pattern={p[2]} base={p[1]} color={p[3]} angle={p[5]} />{p[0]}</button>
          ))}</div>}

          {el && <div className="ed-el">
            <b>{t(lang, 'element')}</b>
            {el.kind === 'text' && <><label>Text<input value={el.text} onChange={(e) => patch({ text: e.target.value })} /></label>
              <label>{t(lang, 'font')}<select value={el.font ?? FONTS[0]} onChange={(e) => patch({ font: e.target.value })}>{FONTS.map((f) => <option key={f}>{f}</option>)}</select></label></>}
            {el.kind !== 'image' && <label className="row">{t(lang, 'color')}<input type="color" value={el.color} onChange={(e) => patch({ color: e.target.value }, false)} /></label>}
            {el.kind !== 'brush' && <>
              <label>{t(lang, 'rotation')}<input type="range" min="-180" max="180" value={el.rot} onPointerDown={remember} onChange={(e) => patch({ rot: Number(e.target.value) }, false)} /></label>
              <div>{[-90, -15, 15, 90].map((d) => <button key={d} onClick={() => patch({ rot: el.rot + d })}>{d > 0 ? `+${d}°` : `${d}°`}</button>)}</div>
              <div className="form">{[num('x', 'X'), num('y', 'Y'), num('w', t(lang, 'width')), num('h', t(lang, 'height'))]}</div>
              <div>
                <button onClick={() => patch({ flipX: !el.flipX })}>{t(lang, 'flipH')}</button>
                <button onClick={() => patch({ flipY: !el.flipY })}>{t(lang, 'flipV')}</button>
                <button onClick={() => patch({ x: width / 2 })}>{t(lang, 'center')}</button>
                <button onClick={() => add(mirrored(el, 'h'))}>{t(lang, 'mirror')}</button>
                <button onClick={() => duplicate(el)}>{t(lang, 'duplicate')}</button>
              </div>
            </>}
            <label>{t(lang, 'opacity')}<input type="range" min="0.1" max="1" step="0.05" value={el.opacity} onPointerDown={remember} onChange={(e) => patch({ opacity: Number(e.target.value) }, false)} /></label>
            {['rect', 'ellipse', 'shape', 'text'].includes(el.kind) && <>
              <label>{t(lang, 'outlineWidth')}<input type="range" min="0" max="60" value={el.strokeWidth ?? 0} onPointerDown={remember} onChange={(e) => patch({ strokeWidth: Number(e.target.value) }, false)} /></label>
              {!!el.strokeWidth && <label className="row">{t(lang, 'outline')}<input type="color" value={el.stroke ?? '#ffffff'} onChange={(e) => patch({ stroke: e.target.value }, false)} /></label>}
              <label className="row"><input type="checkbox" checked={!!el.grad} onChange={(e) => patch({ grad: e.target.checked })} />{t(lang, 'gradient2')}</label>
              {el.grad && <label className="row">{t(lang, 'color2')}<input type="color" value={el.color2 ?? '#ffffff'} onChange={(e) => patch({ color2: e.target.value }, false)} /></label>}
            </>}
          </div>}
          {!!design.elements.some((e) => e.target === target) && <div className="ed-el">
            <b>{t(lang, 'myElements')}</b>
            <div className="lv-els">{[...design.elements].reverse().filter((e) => e.target === target).map((e) => (
              <div key={e.id} className={e.id === selected ? 'sel' : ''}>
                <i style={{ width: 10, height: 10, background: e.color, borderRadius: 2 }} />
                <span onClick={() => setSelected(e.id)}>{e.text ?? (e.shape ? t(lang, 'sh_' + e.shape) : t(lang, 'k_' + e.kind))}</span>
                <button title="▲" onClick={() => order(e.id, 1)}>▲</button><button title="▼" onClick={() => order(e.id, -1)}>▼</button>
                <button title="👁" onClick={() => setFlag(e.id, { hidden: !e.hidden })}>{e.hidden ? '○' : '●'}</button>
                <button title="🔒" onClick={() => setFlag(e.id, { locked: !e.locked })}>{e.locked ? '🔒' : '🔓'}</button>
                <button onClick={() => removeEl(e.id)}>✕</button>
              </div>
            ))}</div>
          </div>}
        </div>
      </aside>

      <footer className="ed-foot">
        <div className="ed-note"><b>{t(lang, 'inLmu')}</b><small>{t(lang, 'inLmuHint')}</small></div>
        {(busy || msg) && <div className="msg">{busy ? t(lang, 'loadingTemplate') : msg}</div>}
        <div className="ed-actions">
          <input value={title} placeholder={t(lang, 'liveryName')} onChange={(e) => setTitle(e.target.value)} />
          <button disabled={!template} onClick={() => { setLibrary(!library); void list(); }}>{t(lang, 'open')}</button>
          <button disabled={!template} onClick={saveNow}>{t(lang, current ? 'saveChanges' : 'save')}</button>
          {current && <button onClick={() => store(true)}>{t(lang, 'saveNew')}</button>}
          <button className="primary" disabled={!template} onClick={() => exportAll(true)}>{t(lang, 'exportGame')}</button>
          <button onClick={() => guard(async () => { if (!(await call<boolean>('liveryFolder'))) setMsg(t(lang, 'noGameDir')); })}>{t(lang, 'openFolder')}</button>
          <button disabled={!template} onClick={() => exportAll(false)}>{t(lang, 'exportFile')}</button>
          <details><summary>{t(lang, 'irTitle')}</summary>
            {irCars.length ? <>
              <select value={irCar} onChange={(e) => setIrCar(e.target.value)}><option value="">{t(lang, 'irCar')}</option>{irCars.map((c) => <option key={c}>{c}</option>)}</select>{' '}
              <input value={irId} maxLength={9} placeholder={t(lang, 'irId')} style={{ width: 130 }} onChange={(e) => setIrId(e.target.value.replace(/\D/g, ''))} />{' '}
              <button disabled={!template || !irCar || !irId} onClick={exportIracing}>{t(lang, 'irSave')}</button>
              <p><small>{t(lang, 'irHint')}</small></p>
            </> : <p><small>{t(lang, 'irNone')}</small></p>}
          </details>
          <button disabled={!template} onClick={() => call('liverySave', JSON.stringify({ ...design, template: template?.name }))}>{t(lang, 'saveProject')}</button>
        </div>
      </footer>
    </div>
  );
}

/** Vorschaubild eines Musters, gezeichnet mit derselben Funktion wie auf dem Auto. */
function Thumb({ pattern, base = '#e9edf2', color = '#15181d', angle = 0 }: { pattern: Fill['pattern']; base?: string; color?: string; angle?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current!.getContext('2d')!;
    g.fillStyle = base; g.fillRect(0, 0, 56, 56);
    fillPattern(g, { pattern, color, scale: pattern === 'fade' ? 14 : 28, angle }, [28, 28]);
  }, [pattern, base, color, angle]);
  return <canvas ref={ref} width={56} height={56} />;
}
