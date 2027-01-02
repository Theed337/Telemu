/** Kleine Zeichnungen zu den Setup-Werten: links „weniger“, rechts „mehr“. Eigene, vereinfachte Darstellungen. */
import type { Art } from '../core/engine/setupGuide';

const INK = '#c9d1dc', HOT = '#35e0c2', DIM = '#57606c';
const tyre = (x: number, y: number, tilt = 0) => <g transform={`rotate(${tilt} ${x} ${y})`}><rect x={x - 9} y={y - 24} width="18" height="48" rx="6" fill="#0b0e12" stroke={INK} strokeWidth="2" /></g>;
const coil = (x: number, turns: number, w: number) => <polyline fill="none" stroke={HOT} strokeWidth={w} points={Array.from({ length: turns * 2 + 1 }, (_, i) => `${x + (i % 2 ? 16 : -16)},${14 + (i * 68) / (turns * 2)}`).join(' ')} />;
const road = <line x1="6" y1="88" x2="134" y2="88" stroke={DIM} strokeWidth="3" />;

function draw(kind: Art, m: boolean) {
  switch (kind) {
    case 'pressure': return <>{road}<path d={m ? 'M42 88 C30 70 30 24 70 22 C110 24 110 70 98 88 Z' : 'M28 88 C20 74 34 30 70 30 C106 30 120 74 112 88 Z'} fill="#0b0e12" stroke={INK} strokeWidth="3" /><line x1={m ? 44 : 28} y1="91" x2={m ? 96 : 112} y2="91" stroke={HOT} strokeWidth="5" /></>;
    case 'compound': return <><circle cx="70" cy="50" r="34" fill="#0b0e12" stroke={m ? '#fff' : '#ff4757'} strokeWidth="8" /><circle cx="70" cy="50" r="14" fill={DIM} /></>;
    case 'camber': return <>{road}{tyre(42, 62, m ? 14 : 3)}{tyre(98, 62, m ? -14 : -3)}<line x1="42" y1="56" x2="98" y2="56" stroke={DIM} strokeWidth="4" /></>;
    case 'toe': return <><g transform={`rotate(${m ? 14 : -14} 40 50)`}>{tyre(40, 50)}</g><g transform={`rotate(${m ? -14 : 14} 100 50)`}>{tyre(100, 50)}</g><path d="M70 40V10M63 18L70 8L77 18" fill="none" stroke={HOT} strokeWidth="3" /></>;
    case 'spring': return <><rect x="46" y="6" width="48" height="7" fill={INK} />{coil(70, m ? 7 : 4, m ? 5 : 3)}<rect x="46" y="84" width="48" height="7" fill={INK} /></>;
    case 'height': return <>{road}<path d={`M20 ${m ? 52 : 70}h20l14-20h34l16 20h18v8H20z`} fill="#1b222b" stroke={INK} strokeWidth="2" /><circle cx="40" cy="76" r="12" fill="#0b0e12" stroke={INK} /><circle cx="104" cy="76" r="12" fill="#0b0e12" stroke={INK} /><path d={`M70 ${m ? 62 : 80}V86`} stroke={HOT} strokeWidth="4" /></>;
    case 'antiroll': return <>{road}<g transform={`rotate(${m ? 3 : 12} 70 60)`}><rect x="34" y="34" width="72" height="28" rx="8" fill="#1b222b" stroke={INK} strokeWidth="2" /></g>{tyre(30, 64)}{tyre(110, 64)}<path d="M30 70H110" stroke={HOT} strokeWidth={m ? 7 : 2} /></>;
    case 'damper': return <><rect x="58" y="6" width="24" height="44" rx="4" fill="#1b222b" stroke={INK} strokeWidth="2" /><rect x="66" y="50" width="8" height="40" fill={INK} /><polyline fill="none" stroke={HOT} strokeWidth="3" points={m ? '8,60 22,40 34,60 48,56 62,60' : '8,60 22,20 36,86 50,34 64,60'} transform="translate(72 0) scale(.9)" /></>;
    case 'wing': return <><g transform={`rotate(${m ? 22 : 6} 62 44)`}><path d="M28 40 Q62 30 104 44 Q62 50 28 40Z" fill={INK} /></g><path d="M62 50V84" stroke={DIM} strokeWidth="5" /><path d={m ? 'M118 40V84M108 72L118 86L128 72' : 'M118 56V74M110 66L118 76L126 66'} fill="none" stroke={HOT} strokeWidth="4" /></>;
    case 'duct': return <><circle cx="96" cy="50" r="30" fill="#0b0e12" stroke={INK} strokeWidth="3" /><circle cx="96" cy="50" r="9" fill={DIM} />{[30, 50, 70].slice(m ? 0 : 1, m ? 3 : 2).map((y) => <path key={y} d={`M8 ${y}H54M46 ${y - 6}L56 ${y}L46 ${y + 6}`} fill="none" stroke={HOT} strokeWidth="3" />)}</>;
    case 'bias': return <><rect x="14" y="46" width="112" height="8" fill={INK} /><path d={`M${m ? 44 : 96} 58l-10 22h20z`} fill={HOT} /><circle cx="22" cy="30" r={m ? 16 : 9} fill="none" stroke={HOT} strokeWidth="3" /><circle cx="118" cy="30" r={m ? 9 : 16} fill="none" stroke={INK} strokeWidth="3" /></>;
    case 'brake': return <><circle cx="70" cy="50" r="34" fill={DIM} stroke={INK} strokeWidth={m ? 8 : 2} /><circle cx="70" cy="50" r="10" fill="#0b0e12" /><path d="M98 24q16 26 0 52" fill="none" stroke={HOT} strokeWidth={m ? 12 : 6} /></>;
    case 'tc': return <>{road}<circle cx="96" cy="62" r="26" fill="#0b0e12" stroke={INK} strokeWidth="4" />{m ? <path d="M20 40l24 10-24 10" fill="none" stroke={HOT} strokeWidth="5" /> : <path d="M64 84q-14-2-22-16m22 20q-22 2-40-10" fill="none" stroke="#ffb020" strokeWidth="4" />}</>;
    case 'abs': return <>{road}<circle cx="70" cy="58" r="28" fill="#0b0e12" stroke={INK} strokeWidth="4" strokeDasharray={m ? '10 6' : undefined} /><path d={m ? 'M10 88h14m10 0h14' : 'M8 86h34'} stroke={m ? HOT : '#ff4757'} strokeWidth="6" /></>;
    case 'diff': return <>{tyre(24, 50)}{tyre(116, 50)}<path d="M34 50H106" stroke={INK} strokeWidth="5" /><circle cx="70" cy="50" r="17" fill="#1b222b" stroke={HOT} strokeWidth={m ? 8 : 2} />{m && <path d="M62 44h16v12H62z" fill={HOT} />}</>;
    case 'gear': return <>{[0, 1, 2, 3, 4].map((i) => <rect key={i} x={16 + i * 23} y={m ? 70 - i * 9 : 70 - i * 15} width="16" height={m ? 14 + i * 9 : 14 + i * 15} fill={i === 4 ? HOT : DIM} />)}</>;
    case 'fuel': return <><rect x="46" y="14" width="48" height="74" rx="6" fill="none" stroke={INK} strokeWidth="3" /><rect x="50" y={m ? 26 : 62} width="40" height={m ? 58 : 22} fill={HOT} /><rect x="58" y="6" width="24" height="8" fill={INK} /></>;
    case 'engine': return <><path d="M30 40h18l8-12h30v12h14l10 10v28H42L30 66z" fill="#1b222b" stroke={INK} strokeWidth="2" /><path d={m ? 'M78 40L62 62h12l-6 20 22-28H76z' : 'M74 50l-8 12h7l-3 10 11-15h-8z'} fill={HOT} /></>;
    default: return <><circle cx="70" cy="50" r="34" fill="none" stroke={INK} strokeWidth="7" /><path d="M38 50H102M70 50V84" stroke={INK} strokeWidth="5" /><path d={m ? 'M104 20a42 42 0 0 1 12 34' : 'M106 30a38 38 0 0 1 6 14'} fill="none" stroke={HOT} strokeWidth="4" /></>;
  }
}
export function SetupArt({ kind, more, label }: { kind: Art; more: boolean; label: string }) {
  return <figure className="sart"><svg viewBox="0 0 140 100" role="img" aria-label={label}>{draw(kind, more)}</svg><figcaption>{label}</figcaption></figure>;
}
