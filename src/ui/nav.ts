/** Das Menü: wenige große Bereiche, darin Reiter. Neue Seite = hier in einen Bereich eintragen. */
export interface Area { id: string; icon: string; pages: string[] }
export const AREAS: Area[] = [
  { id: 'a_home', icon: 'home', pages: ['home'] },
  { id: 'a_show', icon: 'overlays', pages: ['dashboard', 'overlays', 'wheel'] },
  { id: 'a_help', icon: 'headset', pages: ['sound', 'assistant', 'camera'] },
  { id: 'a_learn', icon: 'records', pages: ['report', 'analysis', 'tracks', 'records', 'profile'] },
  { id: 'a_race', icon: 'flag', pages: ['strategy', 'setups', 'team'] },
  { id: 'a_video', icon: 'clips', pages: ['clips', 'archive', 'recordings'] },
  { id: 'a_create', icon: 'livery', pages: ['livery', 'broadcast'] },
  { id: 'a_friends', icon: 'community', pages: ['community'] },
  { id: 'a_settings', icon: 'settings', pages: ['settings'] },
];
export const areaOf = (page: string) => AREAS.find((a) => a.pages.includes(page)) ?? AREAS[0];
