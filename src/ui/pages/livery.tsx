/** Lackierungs-Editor (2D) auf den Vorlagen deiner LMU-Installation. */
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { t } from '../i18n';
import { call, type PageProps } from '../bridge';
import { encodeTga } from '../../core/livery/tga';
import { FONTS, PATTERNS, REGION_COLORS, canvasOf, loadImage, loadTemplate, partAt, render, tgaCanvas, type Design, type Element, type Pattern, type Target, type Template } from '../livery/design';
import { Card } from './common';

type Tool = 'part' | 'move' | 'brush';
/** Selbst erfundene Beispiel-Sponsoren (keine echten Marken). */
const SPONSORS = [['NORDWERK', '#ffffff', 'Arial Black'], ['VOLTARA', '#ffd400', 'Impact'], ['KESTREL OIL', '#ff5a36', 'Bahnschrift'], ['BLAUPUNKTUM', '#4ea1ff', 'Georgia']] as const;
const storedLogos = (): string[] => { try { return JSON.parse(localStorage.getItem('logos') ?? '[]') as string[]; } catch { return []; } };
const empty: Design = { size: 2048, base: '#1b2a41', elements: [] };

export function Livery({ lang }: PageProps) {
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
  const drag = useRef<{ id: number; dx: number; dy: number } | null>(null);
  const width = template?.width ?? design.size, height = template?.height ?? design.size;

  useEffect(() => { void call<string[]>('liveryTemplates').then(setFiles); }, []);
  useEffect(() => { if (view.current) render(view.current, design, template, regionBase, target, { wire, selected: part }); }, [design, template, regionBase, target, width, height, wire, part]);

  const change = (next: Design, remember = true) => { if (remember) setHistory((h) => [...h.slice(-49), design]); setDesign(next); };
  const undo = () => { const last = history.at(-1); if (last) { setDesign(last); setHistory(history.slice(0, -1)); } };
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
  const openTemplate = (name: string) => guard(async () => load(name, await call<Uint8Array>('liveryRead', name)));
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
  const down = (ev: PointerEvent<HTMLCanvasElement>) => {
    const [x, y] = point(ev);
    ev.currentTarget.setPointerCapture(ev.pointerId);
    if (tool === 'part') {
      const id = template ? partAt(template, x, y) : 0;
      setPart(id); setSelected(0);
      if (id) paintPart(id);
      return;
    }
    if (tool === 'brush') {
      const stroke = make('brush', { x: 0, y: 0, w: brush, points: [[x, y]] });
      add(stroke); setTool('brush'); drag.current = { id: stroke.id, dx: 0, dy: 0 };
      return;
    }
    const hit = [...design.elements].reverse().find((e) => e.target === target && (e.kind === 'brush'
      ? e.points!.some(([px, py]) => Math.hypot(px + e.x - x, py + e.y - y) < e.w)
      : Math.abs(x - e.x) < Math.max(e.w / 2, 20) && Math.abs(y - e.y) < Math.max(e.h / 2, 20) && (!e.clip || !template || partAt(template, x, y) === e.clip)));
    setSelected(hit?.id ?? 0);
    if (hit) { setHistory((h) => [...h.slice(-49), design]); drag.current = { id: hit.id, dx: x - hit.x, dy: y - hit.y }; }
  };
  const move = (ev: PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    if (!d) return;
    const [x, y] = point(ev);
    setDesign((now) => ({ ...now, elements: now.elements.map((e) => (e.id !== d.id ? e
      : tool === 'brush' ? { ...e, points: [...e.points!, [x, y] as [number, number]] } : { ...e, x: x - d.dx, y: y - d.dy })) }));
  };

  const exportAll = (toGame: boolean) => guard(async () => {
    const tga = (which: Target) => {
      const c = canvasOf(width, height);
      render(c, design, template, regionBase, which, null);
      return encodeTga(c.getContext('2d')!.getImageData(0, 0, width, height));
    };
    // Material-Karte nur mitschreiben, wenn sie bearbeitet wurde
    const region = regionBase || template?.region || design.materials || design.elements.some((e) => e.target === 'region') ? tga('region') : null;
    const where = await call<string>('liveryExport', tga('paint'), region, toGame);
    if (where) setMsg(t(lang, 'exported', [where]));
  });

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
        <span />
        <button onClick={() => exportAll(false)}>{t(lang, 'exportFile')}</button>
        <button className="primary" onClick={() => exportAll(true)}>{t(lang, 'exportGame')}</button>
      </div>
      {busy && <div className="msg">{t(lang, 'loadingTemplate')}</div>}
      {msg && <div className="msg">{msg}</div>}
      <div className="lv-main">
        <div>
          <div className="toolbar">
            {(['paint', 'region'] as const).map((k) => <button key={k} className={target === k ? 'primary' : ''} onClick={() => { setTarget(k); setSelected(0); if (k === 'region') setColor('#ffffff'); }}>{t(lang, 'lv_' + k)}</button>)}
            {template?.parts && <button className={tool === 'part' ? 'primary' : ''} onClick={() => setTool('part')}>{t(lang, 'toolPart')}</button>}
            <button className={tool === 'move' ? 'primary' : ''} onClick={() => setTool('move')}>{t(lang, 'toolMove')}</button>
            <button className={tool === 'brush' ? 'primary' : ''} onClick={() => setTool('brush')}>{t(lang, 'toolBrush')}</button>
            {tool === 'brush' && <input type="range" min="4" max="300" value={brush} onChange={(e) => setBrush(Number(e.target.value))} />}
            <button onClick={undo} disabled={!history.length}>{t(lang, 'undo')}</button>
            {template?.wire && <label className="row"><input type="checkbox" checked={wire} onChange={(e) => setWire(e.target.checked)} />{t(lang, 'wire')}</label>}
          </div>
          <canvas ref={view} width={width} height={height} onPointerDown={down} onPointerMove={move} onPointerUp={() => (drag.current = null)} />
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
              <button onClick={() => add(make('rect'))}>{t(lang, 'shapeRect')}</button>
              <button onClick={() => add(make('ellipse', { w: width / 8, h: width / 8 }))}>{t(lang, 'shapeEllipse')}</button>
              <button onClick={() => add(make('rect', { w: width / 25, h: height, x: width / 2 - width / 30 }), make('rect', { w: width / 25, h: height, x: width / 2 + width / 30 }))}>{t(lang, 'stripes')}</button>
              <button onClick={() => add(make('text', { text: '42', w: width / 5, h: height / 8 }))}>{t(lang, 'number')}</button>
              <button onClick={() => openFile('logo')}>{t(lang, 'logo')}</button>
            </div>
          </Card>
          <Card title={t(lang, part ? 'patternsPart' : 'patterns')}>
            {PATTERNS.map((p) => <button key={p} onClick={() => addPattern(p)}>{t(lang, 'pat_' + p)}</button>)}
            {target === 'paint' && <div><small>{t(lang, 'presets')}</small><br />{(['split', 'racing', 'fade', 'checker'] as const).map((p) => <button key={p} onClick={() => preset(p)}>{t(lang, 'pre_' + p)}</button>)}</div>}
          </Card>
          {target === 'paint' && <Card title={t(lang, 'sponsors')}>
            {SPONSORS.map(([name, c, font]) => <button key={name} style={{ fontFamily: font }} onClick={() => add(make('text', { text: name, color: c, font, w: width / 6, h: height / 30 }))}>{name}</button>)}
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
            {el.kind !== 'brush' && <button onClick={() => add({ ...el, x: width - el.x, rot: -el.rot })}>{t(lang, 'mirror')}</button>}
            <button onClick={() => change({ ...design, elements: [...design.elements.filter((e) => e.id !== el.id), el] })}>{t(lang, 'toFront')}</button>
            <button className="danger" onClick={() => { change({ ...design, elements: design.elements.filter((e) => e.id !== el.id) }); setSelected(0); }}>{t(lang, 'delete')}</button>
          </Card>}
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
