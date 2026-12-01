import type { IRewardedAdProvider } from '../../contracts/types';
import type { ClassicLeaderboardService } from './ClassicLeaderboard';

export type MiniGamePlatform = 'taptap' | 'douyin' | 'wechat';

export interface SyncStorageApi {
  getStorageSync(key: string): unknown;
  setStorageSync(key: string, value: string): void;
  removeStorageSync(key: string): void;
}

export type RewardedAdOptions = { enabled: boolean; adUnitId: string | null };

export interface RankRect { x: number; y: number; width: number; height: number }
export interface PlatformRankLabel { setText(value: string): void }

/** Shared Cocos artwork primitives offered to platform owned rank views. Coordinates use 750x1334 logical space, origin at bottom-left. */
export interface PlatformRankTheme {
  background(parent: object): void;
  panel(parent: object, rect: RankRect, modal?: boolean): void;
  text(parent: object, value: string, rect: RankRect, fontSize: number, tone?: 'primary' | 'muted'): PlatformRankLabel;
  button(parent: object, label: string, rect: RankRect, action: () => void, icon?: string): void;
}

/** Optional platform-owned UI. Shared gameplay only supplies its existing rank score. */
export interface PlatformPresentation {
  initialize(): void;
  /** True when the platform view receives host-level pointer events directly. */
  handlesOverlayInput?: boolean;
  openLeaderboard(container: object, options: { score: number; rulesVersion: string; onClose: () => void; theme: PlatformRankTheme }): () => void;
  /** Optional platform overlay hit routing for hosts where canvas nodes do not receive native touch events. Coordinates use shared 750x1334 UI space. */
  handleOverlayPointer?(phase: 'start' | 'end' | 'cancel', pointerId: number, x: number, y: number): void;
  /** Returns a user-visible failure message, or null when the host accepted the share request. */
  shareResult(): string | null;
  dispose(): void;
}

export interface PlatformAdapter {
  readonly id: MiniGamePlatform;
  matchesHost(): boolean;
  storage?(): SyncStorageApi | null;
  rewardedAd?(options: RewardedAdOptions): IRewardedAdProvider;
  leaderboard?(): ClassicLeaderboardService | null;
  leaderboardUnavailableMessage?(): string;
  presentation?(): PlatformPresentation | null;
  prepareAssetBundle?(bundleName: string): Promise<void>;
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
