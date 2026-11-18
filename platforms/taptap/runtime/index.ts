import { bindSyncStorage, type PlatformAdapter, type SyncStorageApi } from '../shared/PlatformAdapter';
import { TapClassicLeaderboard } from './TapClassicLeaderboard';
import { TapRewardedAdProvider } from './TapRewardedAdProvider';

type TapHost = Partial<SyncStorageApi> & { createRewardedVideoAd?: unknown };
const tapApi = () => (globalThis as { tap?: TapHost }).tap;

export function createPlatform(config: { leaderboardId: string | null }): PlatformAdapter {
  const leaderboardId = config.leaderboardId?.trim();
  return {
    id: 'taptap',
    matchesHost: () => typeof tapApi()?.getStorageSync === 'function'
      || typeof tapApi()?.createRewardedVideoAd === 'function' || TapClassicLeaderboard.supported(),
    storage: () => bindSyncStorage(tapApi()),
    rewardedAd: policy => new TapRewardedAdProvider(policy),
    leaderboard: () => leaderboardId && TapClassicLeaderboard.supported()
      ? new TapClassicLeaderboard(leaderboardId) : null,
    leaderboardUnavailableMessage: () => leaderboardId
      ? '请在支持排行榜的 TapTap 客户端查看。' : '全服排行榜尚未开放。',
  };
}
