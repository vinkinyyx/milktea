export type HostPlatform = 'taptap' | 'douyin' | 'web';

export interface SyncStorageApi {
  getStorageSync(key: string): unknown;
  setStorageSync(key: string, value: string): void;
  removeStorageSync(key: string): void;
}

type HostGlobal = {
  getStorageSync?: (key: string) => unknown;
  setStorageSync?: (key: string, value: string) => void;
  removeStorageSync?: (key: string) => void;
  createRewardedVideoAd?: (options: { adUnitId: string }) => unknown;
  getSystemInfoSync?: () => unknown;
  getImRankList?: (options: unknown) => void;
};

const tapGlobal = (): HostGlobal | undefined => (globalThis as unknown as { tap?: HostGlobal }).tap;
const douyinGlobal = (): HostGlobal | undefined => (globalThis as unknown as { tt?: HostGlobal }).tt;

/**
 * Single host detector for the shared runtime. TapTap is checked first: its minigame API mirrors the
 * ByteDance surface, so detecting `tt` alone could misclassify injected or vendor shims.
 */
export class PlatformHost {
  static platform(): HostPlatform {
    const tap = tapGlobal();
    if (tap && (typeof tap.getStorageSync === 'function' || typeof tap.createRewardedVideoAd === 'function')) return 'taptap';
    const douyin = douyinGlobal();
    if (douyin && (typeof douyin.getStorageSync === 'function' || typeof douyin.createRewardedVideoAd === 'function'
      || typeof douyin.getSystemInfoSync === 'function' || typeof douyin.getImRankList === 'function')) return 'douyin';
    return 'web';
  }

  static isTapTap(): boolean { return PlatformHost.platform() === 'taptap'; }
  static isDouyin(): boolean { return PlatformHost.platform() === 'douyin'; }
  static isMiniGame(): boolean { return PlatformHost.platform() !== 'web'; }

  /** Synchronous storage for a mini-game host, or null when the browser storage path should be used. */
  static minigameStorage(): (SyncStorageApi & { platform: 'taptap' | 'douyin' }) | null {
    const platform = PlatformHost.platform();
    if (platform === 'web') return null;
    const api = platform === 'taptap' ? tapGlobal() : douyinGlobal();
    if (!api || typeof api.getStorageSync !== 'function' || typeof api.setStorageSync !== 'function'
      || typeof api.removeStorageSync !== 'function') return null;
    return { platform, getStorageSync: api.getStorageSync.bind(api), setStorageSync: api.setStorageSync.bind(api),
      removeStorageSync: api.removeStorageSync.bind(api) };
  }
}
