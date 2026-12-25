/** Lackierungs-Editor (2D und 3D) auf den Vorlagen deiner LMU-Installation. */
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { t } from '../i18n';
import { call, type PageProps } from '../bridge';
import { encodeTga } from '../../core/livery/tga';
import { View3D, type ModelFile } from '../livery/view3d';
import { angleTo, handleAt, inside, local } from '../../core/livery/hit';
import { SHAPES, FONTS, PATTERNS, REGION_COLORS, canvasOf, loadImage, loadTemplate, partAt, render, tgaCanvas, type Design, type Element, type Pattern, type Target, type Template } from '../livery/design';
import { Card } from './common';

type Tool = 'part' | 'move' | 'brush' | 'pick' | 'orbit';
type Sym = 'off' | 'h' | 'v';
interface Drag { mode: 'move' | 'brush' | 'rotate' | 'scale'; ids: number[]; dx: number; dy: number; last: [number, number] }
/** Selbst erfundene Beispiel-Sponsoren (keine echten Marken). */
const SPONSORS = [['NORDWERK', '#ffffff', 'Arial Black'], ['VOLTARA', '#ffd400', 'Impact'], ['KESTREL OIL', '#ff5a36', 'Bahnschrift'], ['BLAUPUNKTUM', '#4ea1ff', 'Georgia']] as const;
const storedLogos = (): string[] => { try { return JSON.parse(localStorage.getItem('logos') ?? '[]') as string[]; } catch { return []; } };
const empty: Design = { size: 2048, base: '#1b2a41', elements: [] };

interface Saved { id: string; name: string; thumb: string; active: boolean }

export function Livery({ lang }: PageProps) {
  const [saved, setSaved] = useState<Saved[]>([]);
  const [current, setCurrent] = useState('');
  const [title, setTitle] = useState('');
  const [toRemove, setToRemove] = useState('');
  const [liveGame, setLiveGame] = useState(false);
  const drafts = useRef<Record<string, Design>>({});
  const stored = useRef(''); // zuletzt gespeicherter Stand der gewählten Lackierung
  const inGame = useRef(''); // Stand, der zuletzt ins Spiel geschrieben wurde
  const [files, setFiles] = useState<string[]>([]);
  const [template, setTemplate] = useState<Template | null>(null);
  const [regionBase, setRegionBase] = useState<HTMLCanvasElement | null>(null);
  const [design, setDesign] = useState<Design>(empty);
  const [history, setHistory] = useState<Design[]>([]);
  const [selected, setSelected] = useState(0);
  const [target, setTarget] = useState<Target>('paint');
  const [tool, setTool] = useState<Tool>('part');
  const [part, setPart] = useState(0);
  const [wire, setWire] = useState(true);
  const [logos, setLogos] = useState(storedLogos);
  const [busy, setBusy] = useState(false);
  const [color, setColor] = useState('#e8222a');
  const [brush, setBrush] = useState(40);
  const [msg, setMsg] = useState('');
  const view = useRef<HTMLCanvasElement>(null);
  const drag = useRef<Drag | null>(null);
  const [future, setFuture] = useState<Design[]>([]);
  const [mode, setMode] = useState<'2d' | '3d'>('2d');
  const [zoom, setZoom] = useState(1);
  const [sym, setSym] = useState<Sym>('off');
  const [model, setModel] = useState<ModelFile | null>(null);
  const [version, setVersion] = useState(0);
  const [texture] = useState(() => canvasOf(2048, 2048));
  const width = template?.width ?? design.size, height = template?.height ?? design.size;

  useEffect(() => { void call<string[]>('liveryTemplates').then(setFiles); }, []);
  /** Größe eines Bildschirmpixels in Vorlagen-Pixeln (für Griffe in passender Größe) */
  const unit = () => { const w = view.current?.clientWidth; return w ? width / w : 3; };
  useEffect(() => {
    if (mode !== '2d' || !view.current) return;
    const handles = tool === 'move' ? design.elements.find((e) => e.id === selected && e.target === target && !e.hidden && !e.locked) : undefined;
    render(view.current, design, template, regionBase, target, { wire, selected: part, handles, unit: unit() });
  }, [mode, design, template, regionBase, target, width, height, wire, part, selected, tool, zoom]);
  useEffect(() => {
    if (mode !== '3d') return;
    if (texture.width !== width || texture.height !== height) { texture.width = width; texture.height = height; }
    // Das Demo-Auto hat eine eigene Abwicklung: Ebenen und Teile der LMU-Vorlage würden dort sinnlos verteilt
    render(texture, design, model ? template : null, regionBase, 'paint', null);
    setVersion((n) => n + 1);
  }, [mode, design, template, regionBase, width, height, model]);

  const remember = () => { setHistory((h) => [...h.slice(-79), design]); setFuture([]); };
  const change = (next: Design, keep = true) => { if (keep) remember(); setDesign(next); };
  const undo = () => { const last = history.at(-1); if (last) { setFuture([design, ...future]); setDesign(last); setHistory(history.slice(0, -1)); } };
  const redo = () => { const next = future[0]; if (next) { setHistory([...history, design]); setDesign(next); setFuture(future.slice(1)); } };
  const el = design.elements.find((e) => e.id === selected);
  const patch = (p: Partial<Element>, remember = true) => change({ ...design, elements: design.elements.map((e) => (e.id === selected ? { ...e, ...p } : e)) }, remember);
  const nextId = () => design.elements.reduce((m, e) => Math.max(m, e.id), 0) + 1;
  const make = (kind: Element['kind'], extra: Partial<Element> = {}): Element =>
    ({ id: nextId(), target, kind, x: width / 2, y: height / 2, w: width / 4, h: height / 12, rot: 0, color, opacity: 1, ...extra });
  const add = (...list: Element[]) => { change({ ...design, elements: [...design.elements, ...list.map((e, i) => ({ ...e, id: nextId() + i }))] }); setSelected(nextId() + list.length - 1); setTool('move'); };

  const addImage = async (src: string) => {
    const img = await loadImage(src);
    const w = width / 8;
    add(make('image', { src, w, h: w * (img.height / img.width) }));
  };
  const addPattern = (pattern: Pattern) => {
    const p = part && template?.parts ? template.parts.parts[part - 1] : null;
    const k = p ? width / template!.parts!.width : 1;
    add(make('pattern', {
      pattern, color2: pattern === 'camo' ? '#222222' : undefined, scale: width / 32,
      ...(p ? { x: (p.x + p.w / 2) * k, y: (p.y + p.h / 2) * k, w: p.w * k, h: p.h * k, clip: part } : { w: width, h: height }),
    }));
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
  const paintPart = (id: number) => {
    const key = target === 'region' ? 'materials' : 'parts';
    const now = { ...(design[key] ?? {}) };
    if (now[id] === color) delete now[id]; else now[id] = color;
    change({ ...design, [key]: now });
  };
  const preset = (kind: 'split' | 'racing' | 'fade' | 'checker') => {
    const full = { target: 'paint' as const, x: width / 2, y: height / 2 };
    const list = {
      split: [make('rect', { ...full, w: width, h: height / 2, y: height * 0.75 })],
      racing: [-1, 1].map((d) => make('rect', { ...full, w: width / 40, h: height, x: width / 2 + (d * width) / 50 })),
      fade: [make('pattern', { ...full, pattern: 'gradient', w: width, h: height })],
      checker: [make('pattern', { ...full, pattern: 'checker', w: width / 4, h: height, x: width * 0.875, scale: width / 40 })],
    }[kind];
    add(...list);
  };
  const guard = (work: () => Promise<void>) => work().catch((e) => setMsg(String(e?.message ?? e)));
  const load = async (name: string, bytes: Uint8Array) => {
    setBusy(true); setPart(0); setMsg('');
    await new Promise((ok) => setTimeout(ok, 50)); // erst den Hinweis zeichnen lassen
    try {
      const next = await loadTemplate(name, bytes);
      setTemplate(next); setMsg(next.parts ? t(lang, 'partsFound', [String(next.parts.parts.length)]) : '');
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
    if (kind === 'template') await load(f.name, f.bytes);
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
      change(saved); setSelected(0);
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
  const down = (x: number, y: number) => {
    if (tool === 'pick') { pickColor(x, y); setTool('brush'); return; }
    if (tool === 'part') {
      const id = template ? partAt(template, x, y) : 0;
      setPart(id); setSelected(0);
      if (id) paintPart(id);
      return;
    }
    if (tool === 'brush') { remember(); startStroke(x, y); return; }
    const sel = design.elements.find((e) => e.id === selected && e.target === target && !e.hidden && !e.locked);
    const handle = mode === '2d' && sel && sel.kind !== 'brush' ? handleAt(sel, x, y, unit() * 14, unit() * 9) : null;
    if (sel && handle) { remember(); drag.current = { mode: handle, ids: [sel.id], dx: 0, dy: 0, last: [x, y] }; return; }
    const hit = [...design.elements].reverse().find((e) => e.target === target && !e.hidden && !e.locked && (e.kind === 'brush'
      ? e.points!.some(([px, py]) => Math.hypot(px + e.x - x, py + e.y - y) < e.w)
      : inside(e, x, y) && (!e.clip || !template || partAt(template, x, y) === e.clip)));
    setSelected(hit?.id ?? 0);
    if (hit) { remember(); drag.current = { mode: 'move', ids: [hit.id], dx: x - hit.x, dy: y - hit.y, last: [x, y] }; }
  };
  const move = (x: number, y: number, shift: boolean) => {
    const d = drag.current;
    if (!d) return;
    if (d.mode === 'brush') {
      // Auf dem 3D-Auto springt die Position an Nähten: dann neu ansetzen statt quer durchzumalen
      if (Math.hypot(x - d.last[0], y - d.last[1]) > width * 0.08) { startStroke(x, y); return; }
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
  return (
    <div className="livery">
      <div className="toolbar">
        <select value="" onChange={(e) => e.target.value && openTemplate(e.target.value)}>
          <option value="">{t(lang, files.length ? 'pickTemplate' : 'noTemplates')}</option>{files.map((f) => <option key={f} value={f}>{f}</option>)}</select>
        <button onClick={() => openFile('template')}>{t(lang, 'openTemplate')}</button>
        <button onClick={() => openFile('project')}>{t(lang, 'openProject')}</button>
        <button onClick={() => call('liverySave', JSON.stringify({ ...design, template: template?.name }))}>{t(lang, 'saveProject')}</button>
        <label className="row"><input type="checkbox" checked={liveGame} disabled={!template} onChange={(e) => setLiveGame(e.target.checked)} />{t(lang, 'liveGame')}</label>
        <span />
        <button onClick={() => exportAll(false)}>{t(lang, 'exportFile')}</button>
        <button className="primary" onClick={() => exportAll(true)}>{t(lang, 'exportGame')}</button>
      </div>
      {busy && <div className="msg">{t(lang, 'loadingTemplate')}</div>}
      {msg && <div className="msg">{msg}</div>}
      {liveGame && <p><small>{t(lang, 'liveHint')}</small></p>}
      <div className="lv-main">
        <div className="lv-list">
          <b>{t(lang, 'myLiveries')}</b>
          {!template && <p><small>{t(lang, 'pickFirst')}</small></p>}
          {template && <>
            <input value={title} placeholder={t(lang, 'liveryName')} onChange={(e) => setTitle(e.target.value)} />
            {current && <button onClick={() => store(false)}>{t(lang, 'saveChanges')}</button>}
            <button className="primary" onClick={() => store(true)}>{t(lang, 'saveNew')}</button>
            {saved.map((x) => (
              <div key={x.id} className={'entry' + (x.id === current ? ' sel' : '')}>
                <img src={x.thumb} alt="" onClick={() => loadSaved(x)} />
                <span>{x.name}{x.active && <i>{t(lang, 'activeInGame')}</i>}</span>
                <button className="danger" onClick={() => remove(x.id)}>{toRemove === x.id ? t(lang, 'delete') + '?' : '✕'}</button>
              </div>
            ))}
          </>}
        </div>
        <div>
          <div className="toolbar">
            {(['2d', '3d'] as const).map((k) => <button key={k} className={mode === k ? 'primary' : ''} onClick={() => { setMode(k); drag.current = null; if (k === '3d' && tool === 'part' && !model) setTool('move'); if (k === '3d') setTarget('paint'); else if (tool === 'orbit') setTool('move'); }}>{t(lang, k === '2d' ? 'view2d' : 'view3d')}</button>)}
            <span />
            {mode === '2d' && (['paint', 'region'] as const).map((k) => <button key={k} className={target === k ? 'primary' : ''} onClick={() => { setTarget(k); setSelected(0); if (k === 'region') setColor('#ffffff'); }}>{t(lang, 'lv_' + k)}</button>)}
            {mode === '3d' && <>
              <button onClick={() => guard(async () => { const f = await call<ModelFile | null>('liveryOpen', 'model'); if (f) setModel(f); })}>{t(lang, 'loadModel')}</button>
              {model && <button onClick={() => setModel(null)}>{t(lang, 'demoCar')}</button>}
            </>}
          </div>
          <div className="toolbar">
            {mode === '3d' && <button className={tool === 'orbit' ? 'primary' : ''} onClick={() => setTool('orbit')}>{t(lang, 'toolOrbit')}</button>}
            {template?.parts && (mode === '2d' || model) && <button className={tool === 'part' ? 'primary' : ''} onClick={() => setTool('part')}>{t(lang, 'toolPart')}</button>}
            <button className={tool === 'move' ? 'primary' : ''} onClick={() => setTool('move')}>{t(lang, 'toolMove')}</button>
            <button className={tool === 'brush' ? 'primary' : ''} onClick={() => setTool('brush')}>{t(lang, 'toolBrush')}</button>
            <button className={tool === 'pick' ? 'primary' : ''} onClick={() => setTool('pick')}>{t(lang, 'toolPick')}</button>
            {tool === 'brush' && <input type="range" min="4" max="300" value={brush} onChange={(e) => setBrush(Number(e.target.value))} />}
            <button onClick={undo} disabled={!history.length}>{t(lang, 'undo')}</button>
            <button onClick={redo} disabled={!future.length}>{t(lang, 'redo')}</button>
            <label className="row">{t(lang, 'symmetry')}<select value={sym} onChange={(e) => setSym(e.target.value as Sym)}>{(['off', 'h', 'v'] as const).map((k) => <option key={k} value={k}>{t(lang, 'sym_' + k)}</option>)}</select></label>
            {mode === '2d' && <label className="row">{t(lang, 'zoom')}<input type="range" min="1" max="6" step="0.25" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} /></label>}
            {mode === '2d' && template?.wire && <label className="row"><input type="checkbox" checked={wire} onChange={(e) => setWire(e.target.checked)} />{t(lang, 'wire')}</label>}
          </div>
          {mode === '2d'
            ? <div className="lv-stage" onWheel={(e) => { if (e.ctrlKey) setZoom((z) => Math.min(6, Math.max(1, z - Math.sign(e.deltaY) * 0.25))); }}>
                <canvas ref={view} width={width} height={height} style={{ width: zoom === 1 ? 'min(100%, calc(100vh - 185px))' : `${zoom * 100}%` }}
                  onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); down(...point(e)); }} onPointerMove={(e) => move(...point(e), e.shiftKey)} onPointerUp={up} />
              </div>
            : <View3D lang={lang} texture={texture} version={version} model={model} orbitOnly={tool === 'orbit'} onDown={down} onMove={move} onUp={up} onError={setMsg} />}
          <p><small>{t(lang, mode === '2d' ? 'help2d' : 'help3d')}</small></p>
          {mode === '3d' && <p className="msg"><small>{t(lang, model ? 'modelNote' : 'demoNote')}</small></p>}
        </div>
        <div>
          {tool === 'part' && template?.parts && <Card title={t(lang, 'toolPart')}>
            <p><small>{t(lang, 'partHint')}</small></p>
            {part > 0 && <p>{t(lang, 'partNo', [String(part)])}</p>}
            <button onClick={() => change({ ...design, [target === 'region' ? 'materials' : 'parts']: {} })}>{t(lang, 'clearParts')}</button>
            {part > 0 && <button onClick={() => setPart(0)}>{t(lang, 'noPart')}</button>}
          </Card>}
          <Card title={t(lang, 'add')}>
            {target === 'paint'
              ? <><input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
                  <label>{t(lang, 'baseColor')}<input type="color" value={design.base} onChange={(e) => change({ ...design, base: e.target.value }, false)} /></label></>
              : <><select value={color} onChange={(e) => setColor(e.target.value)}>{REGION_COLORS.map(([v, k]) => <option key={v} value={v}>{t(lang, k)}</option>)}</select>
                  <button onClick={() => openFile('region')}>{t(lang, 'loadRegion')}</button></>}
            <div>
              <button onClick={() => place(make('rect'))}>{t(lang, 'shapeRect')}</button>
              <button onClick={() => place(make('ellipse', { w: width / 8, h: width / 8 }))}>{t(lang, 'shapeEllipse')}</button>
              <button onClick={() => add(make('rect', { w: width / 25, h: height, x: width / 2 - width / 30 }), make('rect', { w: width / 25, h: height, x: width / 2 + width / 30 }))}>{t(lang, 'stripes')}</button>
              <button onClick={() => place(make('text', { text: '42', w: width / 5, h: height / 8 }))}>{t(lang, 'number')}</button>
              <button onClick={() => openFile('logo')}>{t(lang, 'logo')}</button>
            </div>
            <div><small>{t(lang, 'moreShapes')}</small><br />{SHAPES.map((sh) => <button key={sh} onClick={() => place(make('shape', { shape: sh, w: width / 8, h: width / 8 }))}>{t(lang, 'sh_' + sh)}</button>)}</div>
          </Card>
          <Card title={t(lang, part ? 'patternsPart' : 'patterns')}>
            {PATTERNS.map((p) => <button key={p} onClick={() => addPattern(p)}>{t(lang, 'pat_' + p)}</button>)}
            {target === 'paint' && <div><small>{t(lang, 'presets')}</small><br />{(['split', 'racing', 'fade', 'checker'] as const).map((p) => <button key={p} onClick={() => preset(p)}>{t(lang, 'pre_' + p)}</button>)}</div>}
          </Card>
          {target === 'paint' && <Card title={t(lang, 'sponsors')}>
            {SPONSORS.map(([name, c, font]) => <button key={name} style={{ fontFamily: font }} onClick={() => place(make('text', { text: name, color: c, font, w: width / 6, h: height / 30 }))}>{name}</button>)}
            <div className="logos">{logos.map((src, i) => <img key={i} src={src} alt="" onClick={() => guard(() => addImage(src))} />)}</div>
            <button onClick={() => openFile('logo')}>{t(lang, 'ownLogo')}</button>
          </Card>}
          {el && <Card title={t(lang, 'element')}>
            {el.kind === 'text' && <><label>Text<input value={el.text} onChange={(e) => patch({ text: e.target.value })} /></label>
              <label>{t(lang, 'font')}<select value={el.font ?? FONTS[0]} onChange={(e) => patch({ font: e.target.value })}>{FONTS.map((f) => <option key={f}>{f}</option>)}</select></label></>}
            {el.kind === 'pattern' && <>
              <label>{t(lang, 'color2')}<input type="color" value={el.color2 ?? '#ffffff'} onChange={(e) => patch({ color2: e.target.value }, false)} /></label>
              <label>{t(lang, 'patternSize')}<input type="range" min="20" max="600" value={el.scale ?? 120} onChange={(e) => patch({ scale: Number(e.target.value) }, false)} /></label></>}
            {el.kind !== 'image' && <label>{t(lang, 'color')}<input type="color" value={el.color} onChange={(e) => patch({ color: e.target.value }, false)} /></label>}
            <div className="form">{el.kind !== 'brush' ? [num('x', 'X'), num('y', 'Y'), num('w', t(lang, 'width')), num('h', t(lang, 'height')), num('rot', t(lang, 'rotation'))] : [num('w', t(lang, 'width'))]}</div>
            <label>{t(lang, 'opacity')}<input type="range" min="0.1" max="1" step="0.05" value={el.opacity} onChange={(e) => patch({ opacity: Number(e.target.value) }, false)} /></label>
            {el.kind !== 'brush' && <>
              <label>{t(lang, 'rotation')}<input type="range" min="-180" max="180" value={el.rot} onPointerDown={remember} onChange={(e) => patch({ rot: Number(e.target.value) }, false)} /></label>
              <div>{[-90, -15, 15, 90].map((d) => <button key={d} onClick={() => patch({ rot: el.rot + d })}>{d > 0 ? `+${d}°` : `${d}°`}</button>)}</div>
              <div>
                <button onClick={() => patch({ flipX: !el.flipX })}>{t(lang, 'flipH')}</button>
                <button onClick={() => patch({ flipY: !el.flipY })}>{t(lang, 'flipV')}</button>
                <button onClick={() => patch({ x: width / 2 })}>{t(lang, 'center')}</button>
                <button onClick={() => add(mirrored(el, 'h'))}>{t(lang, 'mirror')}</button>
                <button onClick={() => duplicate(el)}>{t(lang, 'duplicate')}</button>
              </div>
            </>}
            {['rect', 'ellipse', 'shape', 'text'].includes(el.kind) && <>
              <label>{t(lang, 'outlineWidth')}<input type="range" min="0" max="60" value={el.strokeWidth ?? 0} onPointerDown={remember} onChange={(e) => patch({ strokeWidth: Number(e.target.value) }, false)} /></label>
              {!!el.strokeWidth && <label>{t(lang, 'outline')}<input type="color" value={el.stroke ?? '#ffffff'} onChange={(e) => patch({ stroke: e.target.value }, false)} /></label>}
              <label className="row"><input type="checkbox" checked={!!el.grad} onChange={(e) => patch({ grad: e.target.checked })} />{t(lang, 'gradient2')}</label>
              {el.grad && <label>{t(lang, 'color2')}<input type="color" value={el.color2 ?? '#ffffff'} onChange={(e) => patch({ color2: e.target.value }, false)} /></label>}
            </>}
            <button className="danger" onClick={() => removeEl(el.id)}>{t(lang, 'delete')}</button>
          </Card>}
          <Card title={t(lang, 'myElements')}>
            {!design.elements.some((e) => e.target === target) && <p><small>{t(lang, 'noElements')}</small></p>}
            <div className="lv-els">{[...design.elements].reverse().filter((e) => e.target === target).map((e) => (
              <div key={e.id} className={e.id === selected ? 'sel' : ''}>
                <i style={{ width: 10, height: 10, background: e.color, borderRadius: 2 }} />
                <span onClick={() => { setSelected(e.id); setTool('move'); }}>{e.text ?? (e.shape ? t(lang, 'sh_' + e.shape) : t(lang, 'k_' + e.kind))}</span>
                <button title="▲" onClick={() => order(e.id, 1)}>▲</button><button title="▼" onClick={() => order(e.id, -1)}>▼</button>
                <button title="👁" onClick={() => setFlag(e.id, { hidden: !e.hidden })}>{e.hidden ? '○' : '●'}</button>
                <button title="🔒" onClick={() => setFlag(e.id, { locked: !e.locked })}>{e.locked ? '🔒' : '🔓'}</button>
                <button onClick={() => removeEl(e.id)}>✕</button>
              </div>
            ))}</div>
          </Card>
          {template && !!template.layers.length && <Card title={t(lang, 'layers')}>
            {template.layers.map((l, i) => (
              <label key={i} className="row"><input type="checkbox" checked={l.show} onChange={(e) => setTemplate({ ...template, layers: template.layers.map((x, k) => (k === i ? { ...x, show: e.target.checked } : x)) })} />{l.name}{l.guide ? ` (${t(lang, 'guideOnly')})` : ''}</label>
            ))}
            {!!template.skipped.length && <p><small>{t(lang, 'skippedLayers', [[...new Set(template.skipped)].join(', ')])}</small></p>}
          </Card>}
          <p><small>{t(lang, 'liveryNote')}</small></p>
        </div>
      </div>
    </div>
  );
}
