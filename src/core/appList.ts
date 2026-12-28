/** Aus Verknüpfungen eine aufgeräumte Programmliste machen. */
export interface FoundApp { name: string; path: string; action: string }
const NOISE = /uninstall|deinstall|readme|help|hilfe|documentation|dokumentation|website|release notes|license|lizenz/i;
export function shortcutApps(found: { name: string; path: string; content: string }[]): FoundApp[] {
  const seen = new Map<string, FoundApp>();
  for (const f of found) {
    if (NOISE.test(f.name)) continue;
    let action = `app:${f.path}`;
    if (/\.url$/i.test(f.path)) {
      // nur Spiele-Verknüpfungen, keine Webseiten
      const url = /^URL=((?:steam|discord|spotify):\S+)/im.exec(f.content)?.[1];
      if (!url) continue;
      action = `url:${url}`;
    }
    const key = f.name.toLowerCase();
    if (!seen.has(key)) seen.set(key, { name: f.name, path: f.path, action });
  }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
}
