import type { SyncStorageApi } from '../shared/PlatformAdapter';

export interface WechatApi extends Partial<SyncStorageApi> {
  loadSubpackage?: (options: { name: string; success: () => void; fail: (error: { errMsg?: string }) => void }) => unknown;
  getWindowInfo?: () => { windowWidth: number; windowHeight: number; safeArea?: { top: number; bottom: number; left: number; right: number } };
  onTouchStart?: (callback: WechatTouchCallback) => void;
  onTouchEnd?: (callback: WechatTouchCallback) => void;
  onTouchCancel?: (callback: WechatTouchCallback) => void;
  offTouchStart?: (callback: WechatTouchCallback) => void;
  offTouchEnd?: (callback: WechatTouchCallback) => void;
  offTouchCancel?: (callback: WechatTouchCallback) => void;
  showShareMenu?: (options: Record<string, unknown>) => void;
  onShareAppMessage?: (callback: () => Record<string, unknown>) => void;
  offShareAppMessage?: (callback: () => Record<string, unknown>) => void;
  shareAppMessage?: (options: Record<string, unknown>) => void;
  getOpenDataContext?: () => { postMessage: (message: Record<string, unknown>) => void };
  getPrivacySetting?: (options: { success: (result: { needAuthorization: boolean }) => void; fail: (error: unknown) => void }) => void;
  requirePrivacyAuthorize?: (options: { success: () => void; fail: (error: unknown) => void }) => void;
  openPrivacyContract?: (options: { success: () => void; fail: (error: unknown) => void }) => void;
  authorize?: (options: { scope: string; success: () => void; fail: (error: unknown) => void }) => void;
  getSetting?: (options: { success: (result: { authSetting?: Record<string, boolean> }) => void; fail: (error: unknown) => void }) => void;
  openSetting?: (options: { success: (result: { authSetting?: Record<string, boolean> }) => void; fail: (error: unknown) => void }) => void;
}

export type WechatTouchEvent = { changedTouches?: Array<{ identifier?: number; clientX?: number; clientY?: number }>; touches?: Array<{ identifier?: number; clientX?: number; clientY?: number }> };
export type WechatTouchCallback = (event: WechatTouchEvent) => void;

const loadedPackages = new Set<string>();
const packageLoads = new Map<string, Promise<void>>();

export function prepareWechatAssetBundle(bundleName: string): Promise<void> {
  if (!/^[A-Za-z0-9_-]+$/.test(bundleName)) return Promise.reject(new Error('无效的微信分包名称'));
  if (loadedPackages.has(bundleName)) return Promise.resolve();
  const pending = packageLoads.get(bundleName);
  if (pending) return pending;
  const api = wechatApi();
  if (!api?.loadSubpackage) return Promise.reject(new Error(`微信小游戏暂不支持加载 ${bundleName} 分包`));
  const task = new Promise<void>((resolve, reject) => api.loadSubpackage!({ name: bundleName, success: resolve,
    fail: error => reject(new Error(error?.errMsg || `微信分包加载失败: ${bundleName}`)) }))
    .then(() => { loadedPackages.add(bundleName); packageLoads.delete(bundleName); }, error => { packageLoads.delete(bundleName); throw error; });
  packageLoads.set(bundleName, task);
  return task;
}

export function wechatApi(): WechatApi | undefined {
  return (globalThis as typeof globalThis & { wx?: WechatApi }).wx;
}

export function hasWechatHost(): boolean {
  const api = wechatApi();
  return !!api && (typeof api.getStorageSync === 'function' || typeof api.getWindowInfo === 'function'
    || typeof api.getOpenDataContext === 'function' || typeof api.shareAppMessage === 'function');
}

export function bindWechatStorage(api: WechatApi | undefined): SyncStorageApi | null {
  if (typeof api?.getStorageSync !== 'function' || typeof api.setStorageSync !== 'function'
    || typeof api.removeStorageSync !== 'function') return null;
  return {
    getStorageSync: api.getStorageSync.bind(api),
    setStorageSync: api.setStorageSync.bind(api),
    removeStorageSync: api.removeStorageSync.bind(api),
  };
}
