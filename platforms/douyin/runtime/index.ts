import { bindSyncStorage, type PlatformAdapter, type SyncStorageApi } from '../shared/PlatformAdapter';
import { DouyinClassicLeaderboard } from './DouyinClassicLeaderboard';
import { DouyinRewardedAdProvider } from './DouyinRewardedAdProvider';

type DouyinHost = Partial<SyncStorageApi> & { createRewardedVideoAd?: unknown; getSystemInfoSync?: unknown };
const douyinApi = () => (globalThis as { tt?: DouyinHost }).tt;

export function createPlatform(): PlatformAdapter {
  return {
    id: 'douyin',
    matchesHost: () => typeof douyinApi()?.getStorageSync === 'function'
      || typeof douyinApi()?.createRewardedVideoAd === 'function'
      || typeof douyinApi()?.getSystemInfoSync === 'function' || DouyinClassicLeaderboard.supported(),
    storage: () => bindSyncStorage(douyinApi()),
    rewardedAd: policy => new DouyinRewardedAdProvider(policy),
    leaderboard: () => DouyinClassicLeaderboard.supported() ? new DouyinClassicLeaderboard() : null,
    leaderboardUnavailableMessage: () => '请在最新版抖音客户端查看排行榜。',
  };
}
