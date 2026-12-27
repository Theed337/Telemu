/** Setup-Dateien („Strecke/Datei.svm“) nach Strecke gruppiert. */
export const folderOf = (file: string) => file.split(/[\\/]/).slice(0, -1).join('/') || '–';

export function TrackOptions({ files }: { files: string[] }) {
  const folders = [...new Set(files.map(folderOf))].sort((a, b) => a.localeCompare(b));
  return <>{folders.map((f) => <optgroup key={f} label={f}>{files.filter((x) => folderOf(x) === f).map((x) => <option key={x} value={x}>{x.split(/[\\/]/).pop()}</option>)}</optgroup>)}</>;
}
