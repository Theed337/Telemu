/** Freier Editor für Lenkrad-Dash und virtuelles Lenkrad: ziehen, Größe, drehen, stapeln, rückgängig. */
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { t, type Lang } from './i18n';
import { dashHtml, itemBox, FIELDS } from './widgets';
import { DASH_COLS, DASH_ROWS, DECK_SHAPES, MAX_ITEMS, SHAPES, fitItem, type DashDesign, type DashItem } from '../core/dash';
import type { Snapshot } from '../core/core';
import { call } from './bridge';
import { FIELD_GROUPS } from '../core/categories';

interface Props {
  design: DashDesign; page: number; images: Record<string, string>; snap: Snapshot | null; lang: Lang;
  selected: number; select: (id: number) => void; onChange: (d: DashDesign) => void;
  /** zusätzliche Einstellungen zum gewählten Element */
  extra?: (item: DashItem, patch: (p: Partial<DashItem>) => void) => ReactNode;
  /** gesetzt = ein Klick in die Fläche meldet die Stelle in Rastereinheiten */
  onPlace?: (x: number, y: number) => void;
  /** Touch-Bausteine anbieten */
  deck?: boolean;
  /** Inhalt der Gruppe „Tasten“ (Programme und fertige Tasten) */
  keysPanel?: ReactNode;
}
type Drag = { item: DashItem; px: number; py: number; mode: 'move' | 'size' | 'turn' };

/** Bild verkleinern, damit die Einstellungsdatei und der Stream klein bleiben */
export async function smallImage(file: File, start = 512, limit = 400_000): Promise<string> {
  const img = await createImageBitmap(file);
  for (let max = start; max >= 128; max /= 2) {
    const f = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * f)); c.height = Math.max(1, Math.round(img.height * f));
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    const data = c.toDataURL('image/webp', 0.9);
    if (data.length <= limit) return data;
  }
  throw new Error('err_image');
}

export const fieldName = (lang: Lang, field: string) => (field === 'leds' ? t(lang, 'dashLeds') : field === 'tyres' ? t(lang, 'dashTyres') : (SHAPES as readonly string[]).includes(field) ? t(lang, 'el_' + field) : t(lang, FIELDS[field]?.label ?? field));

export function CanvasEditor({ design, page: no, images, snap, lang, selected, select, onChange, extra, onPlace, deck, keysPanel }: Props) {
  const [menu, setMenu] = useState('');
  const [snapOn, setSnapOn] = useState(false);
  const [draft, setDraft] = useState<DashDesign | null>(null);
  const [own, setOwn] = useState<Record<string, string>>({});
  const past = useRef<DashDesign[]>([]), future = useRef<DashDesign[]>([]), lastPush = useRef(0);
  const box = useRef<HTMLDivElement>(null), drag = useRef<Drag | null>(null), latest = useRef(design);
  const shown = draft ?? design, page = shown.pages[no] ?? shown.pages[0];
  const item = page.items.find((i) => i.id === selected);

  const commit = (next: DashDesign, keep = true) => {
    // schnelle Folgen (Schieberegler, Tippen) ergeben nur einen Rückgängig-Schritt
    if (keep && Date.now() - lastPush.current > 600) { past.current = [...past.current.slice(-59), design]; future.current = []; }
    if (keep) lastPush.current = Date.now();
    onChange(next);
  };
  const withItems = (items: DashItem[], from = design): DashDesign => ({ ...from, pages: from.pages.map((p, n) => (n === no ? { ...p, items } : p)) });
  const patched = (id: number, p: Partial<DashItem>) => withItems(page.items.map((i) => (i.id === id ? fitItem({ ...i, ...p }) : i)));
  const patch = (p: Partial<DashItem>) => item && commit(patched(item.id, p));
  const nextId = () => page.items.reduce((m, i) => Math.max(m, i.id), 0) + 1;
  const add = (field: string, more: Partial<DashItem> = {}) => {
    if (page.items.length >= MAX_ITEMS) return;
    const size: Record<string, [number, number]> = { leds: [12, 1], swheel: [6, 8], pedals: [4, 5], pThrottle: [1, 5], pBrake: [1, 5], pClutch: [1, 5], pHandbrake: [1, 4], swGt: [6, 6], swProto: [6, 6], swFormula: [6, 6], paddleL: [1, 3], paddleR: [1, 3], button: [0.6, 0.6], sbutton: [0.6, 0.6], rotary: [0.8, 0.8], plates: [4, 5], text: [4, 1], rect: [3, 2], ellipse: [2, 3], image: [3, 3], key: [2.4, 2], media: [6, 4], web: [5, 5] };
    const [w, h] = size[field] ?? [3, 2], id = nextId();
    if (['button', 'sbutton', 'rotary', 'paddleL', 'paddleR'].includes(field) && page.items.some((i) => i.field.startsWith('sw'))) more = { spin: true, ...more };
    commit(withItems([...page.items, fitItem({ id, field, x: (DASH_COLS - w) / 2, y: (DASH_ROWS - h) / 2, w, h, color: '', ...(field === 'text' ? { text: 'TEXT' } : field === 'key' ? { text: 'TASTE', icon: 'flag' } : {}), ...more })]));
    select(id);
  };
  const upload = async (file: File) => {
    const data = await smallImage(file);
    const key = await call<string>('imageAdd', data);
    setOwn((o) => ({ ...o, [key]: data }));
    add('image', { image: key });
  };
  const remove = () => { if (item) { select(0); commit(withItems(page.items.filter((i) => i.id !== item.id))); } };
  const copy = () => { if (item && page.items.length < MAX_ITEMS) { const id = nextId(); commit(withItems([...page.items, fitItem({ ...item, id, x: item.x + 0.5, y: item.y + 0.5, bind: undefined })])); select(id); } };
  const stack = (to: 'front' | 'back') => { if (item) { const rest = page.items.filter((i) => i.id !== item.id); commit(withItems(to === 'front' ? [...rest, item] : [item, ...rest])); } };
  const undo = () => { const d = past.current.pop(); if (d) { future.current.push(design); lastPush.current = 0; onChange(d); } };
  const redo = () => { const d = future.current.pop(); if (d) { past.current.push(design); lastPush.current = 0; onChange(d); } };

  const down = (e: PointerEvent<HTMLElement>, it: DashItem, mode: Drag['mode']) => {
    e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId);
    box.current?.focus({ preventScroll: true });
    select(it.id); latest.current = design;
    drag.current = { item: it, px: e.clientX, py: e.clientY, mode };
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current, el = box.current;
    if (!d || !el) return;
    const r = el.getBoundingClientRect(), step = snapOn ? 0.5 : 0.01;
    const to = (v: number) => Math.round(v / step) * step;
    const dx = ((e.clientX - d.px) / r.width) * DASH_COLS, dy = ((e.clientY - d.py) / r.height) * DASH_ROWS;
    let p: Partial<DashItem>;
    if (d.mode === 'move') p = { x: to(d.item.x + dx), y: to(d.item.y + dy) };
    else if (d.mode === 'size') p = { w: Math.min(Math.max(0.5, to(d.item.w + dx)), DASH_COLS - d.item.x), h: Math.min(Math.max(0.5, to(d.item.h + dy)), DASH_ROWS - d.item.y) };
    else {
      const cx = r.left + ((d.item.x + d.item.w / 2) / DASH_COLS) * r.width, cy = r.top + ((d.item.y + d.item.h / 2) / DASH_ROWS) * r.height;
      const deg = (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI + 90, s = snapOn ? 15 : 1;
      p = { rot: ((Math.round(deg / s) * s + 540) % 360) - 180 };
    }
    latest.current = patched(d.item.id, p); setDraft(latest.current);
  };
  const up = () => {
    if (!drag.current) return;
    drag.current = null;
    if (latest.current !== design) { lastPush.current = 0; commit(latest.current); }
    setDraft(null);
  };
  const keys = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 0.5 : 0.05, mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    const arrows: Record<string, [number, number]> = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };
    if (mod && k === 'z') undo(); else if (mod && k === 'y') redo(); else if (mod && k === 'd') copy();
    else if (k === 'delete' || k === 'backspace') remove();
    else if (arrows[k] && item) patch({ x: item.x + arrows[k][0] * step, y: item.y + arrows[k][1] * step });
    else return;
    e.preventDefault();
  };
  useEffect(() => { lastPush.current = 0; }, [selected]);

  const src = (key: string) => own[key] ?? images[key] ?? '';
  const slider = (label: string, value: number, min: number, max: number, step: number, set: (v: number) => void) =>
    <label>{t(lang, label)}<input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(Number(e.target.value))} /></label>;
  const colorInput = (label: string, key: 'color' | 'fill') =>
    <label>{t(lang, label)}<input type="color" value={item?.[key] || '#ffffff'} onChange={(e) => patch({ [key]: e.target.value })} /><button disabled={!item?.[key]} onClick={() => patch({ [key]: '' })}>×</button></label>;
  const isShape = !!item && (SHAPES as readonly string[]).includes(item.field);
  return (
    <>
      <div className="toolbar">
        <button className={menu ? '' : 'primary'} onClick={() => setMenu(menu ? '' : deck ? 'pg_keys' : 'pg_drive')}>{t(lang, menu ? 'pg_close' : 'pg_add')}</button>
        <button disabled={!past.current.length} onClick={undo}>↶ {t(lang, 'undo')}</button>
        <button disabled={!future.current.length} onClick={redo}>↷ {t(lang, 'redo')}</button>
        <label className="row"><input type="checkbox" checked={snapOn} onChange={(e) => setSnapOn(e.target.checked)} />{t(lang, 'snapGrid')}</label>
      </div>
      {menu && <div className="addmenu">
        <div className="tabs">{[...(deck ? ['pg_keys'] : []), ...FIELD_GROUPS.map(([g]) => g), 'pg_shapes', 'pg_wheel'].map((g) => <button key={g} className={menu === g ? 'sel' : ''} onClick={() => setMenu(g)}>{t(lang, g)}</button>)}</div>
        {menu === 'pg_keys' && <>
          {keysPanel}
          <div className="addlist">{SHAPES.filter((f) => DECK_SHAPES.includes(f)).map((f) => <button key={f} onClick={() => add(f)}>+ {t(lang, 'el_' + f)}</button>)}</div>
        </>}
        <div className="addlist">
          {FIELD_GROUPS.find(([g]) => g === menu)?.[1].map((f) => <button key={f} onClick={() => add(f)}>+ {fieldName(lang, f)}</button>)}
          {menu === 'pg_shapes' && ['text', 'rect', 'ellipse'].map((f) => <button key={f} onClick={() => add(f)}>+ {t(lang, 'el_' + f)}</button>)}
          {menu === 'pg_shapes' && <label className="filebtn">+ {t(lang, 'el_image')}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void upload(f); }} /></label>}
          {menu === 'pg_wheel' && SHAPES.filter((f) => !['image', 'swImage', 'hot', 'text', 'rect', 'ellipse'].includes(f) && !DECK_SHAPES.includes(f)).map((f) => <button key={f} onClick={() => add(f)}>+ {t(lang, 'el_' + f)}</button>)}
        </div>
      </div>}
      <div className="dashbox">
        <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: dashHtml(shown, snap, lang, no, src) }} />
        <div className="hits" ref={box} tabIndex={0} onKeyDown={keys} onPointerDown={() => select(0)}>
          {page.items.map((i) => (
            <div key={i.id} className={i.id === selected ? 'sel' : ''} title={fieldName(lang, i.field)} style={Object.fromEntries(itemBox(i).split(';').map((s) => s.split(':')))}
              onPointerDown={(e) => down(e, i, 'move')} onPointerMove={move} onPointerUp={up}>
              <i className="size" onPointerDown={(e) => down(e, i, 'size')} onPointerMove={move} onPointerUp={up} />
              <i className="turn" onPointerDown={(e) => down(e, i, 'turn')} onPointerMove={move} onPointerUp={up} />
            </div>
          ))}
          {onPlace && <div className="place" onPointerDown={(e) => {
            e.preventDefault(); e.stopPropagation();
            const r = e.currentTarget.parentElement!.getBoundingClientRect();
            onPlace(((e.clientX - r.left) / r.width) * DASH_COLS, ((e.clientY - r.top) / r.height) * DASH_ROWS);
          }} />}
        </div>
      </div>
      {!item && <p className="note">{t(lang, 'pg_tap')}</p>}
      {item && <div className="props">
        <b>{fieldName(lang, item.field)}</b>
        <div className="toolbar">
          <button onClick={copy}>{t(lang, 'duplicate')}</button>
          <button className="danger" onClick={remove}>{t(lang, 'delete')}</button>
        </div>
        {['text', 'button', 'sbutton', 'rotary', 'key'].includes(item.field) && <label>{t(lang, 'el_text')}<input value={item.text ?? ''} maxLength={60} onChange={(e) => patch({ text: e.target.value })} onKeyDown={(e) => e.stopPropagation()} /></label>}
        {extra?.(item, patch)}
        {item.field !== 'leds' && item.field !== 'image' && item.field !== 'swImage' && colorInput('color', 'color')}
        <details className="more">
          <summary>{t(lang, 'pg_more')}</summary>
          <div>
            <button onClick={() => stack('front')}>{t(lang, 'toFront')}</button>
            <button onClick={() => stack('back')}>{t(lang, 'toBack')}</button>
            {item.field !== 'rect' && item.field !== 'ellipse' && colorInput('o_bg', 'fill')}
            {slider('opacity', item.opacity ?? 1, 0.1, 1, 0.05, (v) => patch({ opacity: v }))}
            {slider('rotation', item.rot ?? 0, -180, 180, 1, (v) => patch({ rot: v }))}
            {!isShape && slider('textSize', item.size ?? 1, 0.4, 2.5, 0.05, (v) => patch({ size: v }))}
            {item.field !== 'ellipse' && slider('corners', item.radius ?? 0, 0, 50, 1, (v) => patch({ radius: v }))}
            {(!isShape || item.field.startsWith('p')) && item.field !== 'leds' && <label className="row"><input type="checkbox" checked={!item.nolabel} onChange={(e) => patch({ nolabel: !e.target.checked })} />{t(lang, 'showLabel')}</label>}
            {page.items.some((i) => i.field.startsWith('sw')) && !item.field.startsWith('sw') && <label className="row"><input type="checkbox" checked={!!item.spin} onChange={(e) => patch({ spin: e.target.checked })} />{t(lang, 'spinWithWheel')}</label>}
          </div>
        </details>
        <p className="note">{t(lang, 'canvasHint')}</p>
      </div>}
    </>
  );
}
