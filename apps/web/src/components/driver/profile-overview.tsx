import {avatarUrl} from './driver-photo';
import type { WorkspaceData } from '@/lib/workspace-data';
import { Garage } from './garage';

export type ProfileView = 'overview' | 'data' | 'achievements' | 'referrals' | 'connections';

export function ProfileOverview({ workspace, onNavigate }: { workspace: WorkspaceData; onNavigate: (v: ProfileView) => void }) {
 return <Garage photo={avatarUrl(workspace.user)} name={workspace.user?.name||'Motorista FlashMob'} onNavigate={onNavigate}/>;
}
