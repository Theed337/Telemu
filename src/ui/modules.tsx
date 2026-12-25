/** Modulregister der Oberfläche: neue Seite = neue Datei in pages/ + eine Zeile hier. */
import { CommunityPage } from './pages/community';
import type { ComponentType } from 'react';
import type { PageProps } from './bridge';
import { Dashboard } from './pages/dashboard';
import { Strategy } from './pages/strategy';
import { Analysis } from './pages/analysis';
import { Archive } from './pages/archive';
import { Recordings } from './pages/recordings';
import { Overlays } from './pages/overlays';
import { Settings } from './pages/settings';
import { Modules } from './pages/status';
import { Team } from './pages/team';
import { Setups } from './pages/setups';
import { Tracks } from './pages/tracks';
import { Broadcast } from './pages/broadcast';
import { Livery } from './pages/livery';
import { ProfilePage } from './pages/profile';
import { Wheel } from './pages/wheel';

export const modules: { id: string; group: string; page: ComponentType<PageProps> }[] = [
  { id: 'dashboard', group: 'g_drive', page: Dashboard },
  { id: 'overlays', group: 'g_drive', page: Overlays },
  { id: 'broadcast', group: 'g_drive', page: Broadcast },
  { id: 'strategy', group: 'g_plan', page: Strategy },
  { id: 'team', group: 'g_plan', page: Team },
  { id: 'setups', group: 'g_plan', page: Setups },
  { id: 'tracks', group: 'g_review', page: Tracks },
  { id: 'analysis', group: 'g_review', page: Analysis },
  { id: 'archive', group: 'g_review', page: Archive },
  { id: 'profile', group: 'g_review', page: ProfilePage },
  { id: 'recordings', group: 'g_review', page: Recordings },
  { id: 'livery', group: 'g_create', page: Livery },
  { id: 'wheel', group: 'g_create', page: Wheel },
  { id: 'community', group: 'g_community', page: CommunityPage },
  { id: 'settings', group: 'g_system', page: Settings },
  { id: 'modules', group: 'g_system', page: Modules },
];
