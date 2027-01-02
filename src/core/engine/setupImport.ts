/** Heruntergeladene Setups einsortieren: Dateiname säubern und nie etwas überschreiben. */
export function freeSetupName(file: string, taken: string[]): string | null {
  const base = file.replace(/^.*[\\/]/, '');
  if (!/\.svm$/i.test(base)) return null;
  const stem = base.slice(0, -4).replace(/[^\p{L}\p{N} ._()-]/gu, '_').trim() || 'Setup';
  const used = new Set(taken.map((x) => x.toLowerCase()));
  let name = `${stem}.svm`;
  for (let i = 2; used.has(name.toLowerCase()); i++) name = `${stem} (${i}).svm`;
  return name;
}
