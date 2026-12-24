/** Modulregister der Oberfläche: neue Seite = neue Datei in pages/ + eine Zeile hier. */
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
import { ProfilePage } from './pages/profile';

export const modules: { id: string; page: ComponentType<PageProps> }[] = [
  { id: 'dashboard', page: Dashboard },
  { id: 'strategy', page: Strategy },
  { id: 'team', page: Team },
  { id: 'analysis', page: Analysis },
  { id: 'archive', page: Archive },
  { id: 'profile', page: ProfilePage },
  { id: 'recordings', page: Recordings },
  { id: 'overlays', page: Overlays },
  { id: 'settings', page: Settings },
  { id: 'modules', page: Modules },
];
