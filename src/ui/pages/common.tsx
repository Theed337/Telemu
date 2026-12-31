import type { ReactNode } from 'react';
import { iconSvg } from '../icons';
export const Icon = ({ name, size = 18 }: { name: string; size?: number }) => <i className="ico" dangerouslySetInnerHTML={{ __html: iconSvg(name, size) }} />;
export const Card = ({ title, tag, children, wide }: { title: string; tag?: string; children: ReactNode; wide?: boolean }) => (
  <section className={'card' + (wide ? ' wide' : '')}><h2>{title}{tag && <em>{tag}</em>}</h2>{children}</section>
);
export const Stat = ({ k, v, cls }: { k: string; v: ReactNode; cls?: string }) => <div className={'stat ' + (cls ?? '')}><small>{k}</small><b>{v}</b></div>;
export const Table = ({ head, rows }: { head: string[]; rows: ReactNode[][] }) => (
  <table><thead><tr>{head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
    <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody></table>
);
