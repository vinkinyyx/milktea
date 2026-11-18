import type { IRewardedAdProvider } from '../../contracts/types';
import type { ClassicLeaderboardService } from './ClassicLeaderboard';

export type MiniGamePlatform = 'taptap' | 'douyin' | 'wechat';

export interface SyncStorageApi {
  getStorageSync(key: string): unknown;
  setStorageSync(key: string, value: string): void;
  removeStorageSync(key: string): void;
}

export type RewardedAdOptions = { enabled: boolean; adUnitId: string | null };

export interface PlatformAdapter {
  readonly id: MiniGamePlatform;
  matchesHost(): boolean;
  storage?(): SyncStorageApi | null;
  rewardedAd?(options: RewardedAdOptions): IRewardedAdProvider;
  leaderboard?(): ClassicLeaderboardService | null;
  leaderboardUnavailableMessage?(): string;
}

export function bindSyncStorage(api: Partial<SyncStorageApi> | undefined): SyncStorageApi | null {
  if (typeof api?.getStorageSync !== 'function' || typeof api.setStorageSync !== 'function'
    || typeof api.removeStorageSync !== 'function') return null;
  return {
    getStorageSync: api.getStorageSync.bind(api),
    setStorageSync: api.setStorageSync.bind(api),
    removeStorageSync: api.removeStorageSync.bind(api),
  };
}
