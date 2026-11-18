import { DEBUG } from 'cc/env';
import type { IRewardedAdProvider, RewardedShakePolicy, SpillRevivePolicy } from '../../contracts/types';
import { FakeRewardedAdProvider } from '../../debug/FakeRewardedAdProvider';
import type { RewardedAdOptions } from './PlatformAdapter';
import { PlatformHost } from './PlatformHost';

export interface RewardedAdEnvironment { provider: IRewardedAdProvider; policy: RewardedShakePolicy }
export interface ReviveAdEnvironment { provider: IRewardedAdProvider; policy: SpillRevivePolicy }

function realRewardedAdProvider(policy: RewardedAdOptions): IRewardedAdProvider {
  return PlatformHost.adapter()?.rewardedAd?.(policy) ?? {
    providerName: 'unavailable',
    capability: () => !policy.enabled ? 'DISABLED' : policy.adUnitId ? 'UNSUPPORTED' : 'UNCONFIGURED',
    prepare: async () => ({
      ok: false,
      error: { code: 'REWARD_AD_UNSUPPORTED', message: '当前平台不支持激励视频。', retryable: false },
    }),
    show: async attemptId => ({ kind: 'UNAVAILABLE', attemptId, errorCode: 'REWARD_AD_UNSUPPORTED' }),
    dispose: () => {},
  };
}

export function createRewardedAdEnvironment(policy: RewardedShakePolicy): RewardedAdEnvironment {
  if (DEBUG) {
    const mode = FakeRewardedAdProvider.modeFromQuery();
    if (mode) {
      console.info('[debug-mock] rewarded shake enabled via ?rewardedMock, real ads are NOT shown');
      return { provider: new FakeRewardedAdProvider(mode, policy), policy: { ...policy, enabled: true, adUnitId: 'debug-mock' } };
    }
  }
  return { provider: realRewardedAdProvider(policy), policy };
}
export function createReviveAdEnvironment(policy: SpillRevivePolicy): ReviveAdEnvironment {
  if (DEBUG) {
    const mode = FakeRewardedAdProvider.modeFromQuery();
    if (mode) {
      console.info('[debug-mock] spill revive enabled via ?rewardedMock, real ads are NOT shown');
      // Local closed-loop testing only: bypass first-session gates so a fixture spill can reach the offer.
      return {
        provider: new FakeRewardedAdProvider(mode, policy),
        policy: { ...policy, enabled: true, adUnitId: 'debug-mock', minForegroundSecondsFirstSession: 0, requireTutorialComplete: false, requireFirstNaturalRunCompleted: false },
      };
    }
  }
  return { provider: realRewardedAdProvider(policy), policy };
}
