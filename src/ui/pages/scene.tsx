/** Die Rennstrecke bei Nacht auf der Startseite: in wenigen Bildpunkten gezeichnet und hochskaliert. */
import { useEffect, useRef } from 'react';

const H = 76, K = 3;
const rnd = (i: number) => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); };

export function Scene({ fast }: { fast: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), speed = useRef(fast);
  speed.current = fast;
  useEffect(() => {
    const canvas = ref.current!, g = canvas.getContext('2d')!;
    const cars = [0, 1].map((i) => { const img = new Image(); img.src = `px/car${i}.png`; return img; });
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let dist = 0, tick = 0, raf = 0, last = 0;
    const box = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(Math.round(x), y, w, h); };
    /** Wiederholt ein Muster über die Breite, verschoben um einen Teil der Strecke (hinten langsamer). */
    const loop = (step: number, factor: number, draw: (x: number, i: number) => void) => {
      const off = dist * factor, first = Math.floor(off / step);
      for (let i = first; i * step - off < canvas.width + step; i++) draw(i * step - off, i);
    };
    const paint = () => {
      const w = canvas.width;
      [['#090d1f', 0, 12], ['#101638', 12, 10], ['#1c2150', 22, 8], ['#2f2a62', 30, 6], ['#4c3470', 36, 4]].forEach(([c, y, h]) => box(0, y as number, w, h as number, c as string));
      for (let i = 0; i < w / 5; i++) if ((tick + i * 7) % 90 > 6) box(rnd(i) * w, Math.floor(rnd(i + 99) * 28), 1, 1, i % 5 ? '#8894b0' : '#eef3fb');
      box(w - 34, 7, 8, 10, '#eef3fb'); box(w - 35, 8, 10, 8, '#eef3fb'); box(w - 31, 9, 3, 3, '#c9d2e6');
      loop(46, 0.06, (x, i) => { const h = 6 + Math.floor(rnd(i) * 8); box(x, 40 - h, 48, h, '#171a3d'); box(x + 8, 37 - h, 26, 3, '#171a3d'); });
      // Tribüne mit Publikum
      loop(64, 0.25, (x, i) => {
        box(x, 34, 52, 12, '#1b2238'); box(x - 2, 32, 56, 2, '#46557a');
        for (let n = 0; n < 60; n++) box(x + 2 + (n % 20) * 2.5, 36 + Math.floor(n / 20) * 3, 1, 2, ['#ff4d5e', '#ffd23f', '#3df0c2', '#4ea8ff', '#8894b0'][Math.floor(rnd(i * 61 + n + Math.floor((tick + n * 9) / 40)) * 5)]);
        box(x + 58, 20, 1, 26, '#46557a'); box(x + 55, 18, 7, 3, '#eef3fb'); box(x + 54, 21, 9, 1, '#8a86b8');
      });
      box(0, 46, w, 2, '#46557a'); loop(9, 0.6, (x) => box(x, 44, 1, 6, '#2b3550'));
      box(0, 50, w, 3, '#1c5a3a'); box(0, 53, w, 17, '#151b28'); box(0, 53, w, 1, '#eef3fb');
      loop(7, 1, (x, i) => box(x + rnd(i) * 6, 55 + Math.floor(rnd(i + 5) * 13), 1, 1, '#222a40'));
      loop(28, 1, (x) => box(x, 61, 12, 1, '#46557a'));
      loop(16, 1, (x) => { box(x, 70, 8, 3, '#ff4d5e'); box(x + 8, 70, 8, 3, '#eef3fb'); });
      box(0, 73, w, 3, '#1c5a3a');
      // Wagen samt Schatten und Fahrtwind
      const cx = Math.round(w * 0.6), moving = !still;
      box(cx + 4, 66, 90, 2, 'rgba(0,0,0,.55)');
      if (speed.current && moving) for (let i = 0; i < 6; i++) box(cx - 8 - ((tick * 5 + i * 23) % 60), 42 + i * 4, 8 + (i % 3) * 4, 1, 'rgba(238,243,251,.45)');
      const img = cars[moving ? Math.floor(dist / 5) % 2 : 0];
      if (img.complete) g.drawImage(img, cx, 31 + (moving && Math.floor(dist / 23) % 2 ? 1 : 0));
    };
    const size = () => { canvas.width = Math.ceil(canvas.clientWidth / K); canvas.height = H; g.imageSmoothingEnabled = false; paint(); };
    const run = (now: number) => {
      raf = requestAnimationFrame(run);
      if (now - last < 50 || document.hidden) return;
      last = now; tick++; dist += speed.current ? 5 : 1.2; paint();
    };
    size();
    cars[0].onload = paint;
    const watch = new ResizeObserver(size); watch.observe(canvas);
    if (!still) raf = requestAnimationFrame(run);
    return () => { cancelAnimationFrame(raf); watch.disconnect(); };
  }, []);
  return <canvas ref={ref} className="scene" style={{ height: H * K }} aria-hidden="true" />;
}
