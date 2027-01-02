/** Modulregister der Oberfläche: neue Seite = neue Datei in pages/ + eine Zeile hier. */
import { CameraPage } from './pages/camera';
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
import { Team } from './pages/team';
import { Setups } from './pages/setups';
import { Tracks } from './pages/tracks';
import { Broadcast } from './pages/broadcast';
import { LiveryOpen } from './pages/liveryopen';
import { ProfilePage } from './pages/profile';
import { AssistantPage } from './pages/assistant';
import { ClipsPage } from './pages/clips';
import { ReportPage } from './pages/report';
import { RecordsPage } from './pages/records';
import { Wheel } from './pages/wheel';
import { Sound } from './pages/sound';
import { NewsPage } from './pages/news';
import { LightsPage } from './pages/lights';
import { RecapPage } from './pages/recap';
import { Intelligence } from './pages/intelligence';

export const modules: { id: string; group: string; page: ComponentType<PageProps> }[] = [
  { id: 'dashboard', group: 'g_drive', page: Dashboard },
  { id: 'overlays', group: 'g_drive', page: Overlays },
  { id: 'sound', group: 'g_drive', page: Sound },
  { id: 'lights', group: 'g_drive', page: LightsPage },
  { id: 'camera', group: 'g_drive', page: CameraPage },
  { id: 'broadcast', group: 'g_drive', page: Broadcast },
  { id: 'strategy', group: 'g_plan', page: Strategy },
  { id: 'assistant', group: 'g_plan', page: AssistantPage },
  { id: 'team', group: 'g_plan', page: Team },
  { id: 'setups', group: 'g_plan', page: Setups },
  { id: 'report', group: 'g_review', page: ReportPage },
  { id: 'clips', group: 'g_review', page: ClipsPage },
  { id: 'records', group: 'g_review', page: RecordsPage },
  { id: 'tracks', group: 'g_review', page: Tracks },
  { id: 'analysis', group: 'g_review', page: Analysis },
  { id: 'archive', group: 'g_review', page: Archive },
  { id: 'profile', group: 'g_review', page: ProfilePage },
  { id: 'recap', group: 'g_review', page: RecapPage },
  { id: 'intelligence', group: 'g_review', page: Intelligence },
  { id: 'recordings', group: 'g_review', page: Recordings },
  { id: 'livery', group: 'g_create', page: LiveryOpen },
  { id: 'wheel', group: 'g_create', page: Wheel },
  { id: 'community', group: 'g_community', page: CommunityPage },
  { id: 'news', group: 'g_system', page: NewsPage },
  { id: 'settings', group: 'g_system', page: Settings },
];
