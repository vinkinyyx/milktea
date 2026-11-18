import type { ClassicLeaderboardService, ClassicRankEntry, ClassicRankScore } from '../shared/ClassicLeaderboard';

type Callback<T> = { success?: (value: T) => void; fail?: (error: unknown) => void };
type DouyinRankApi = {
  login?(options: Callback<unknown>): void;
  setImRankData?(options: {
    dataType: 0 | 1; value: string; priority?: number; extra?: string; zoneId?: string;
    success?: () => void; fail?: (error: unknown) => void;
  }): void;
  getImRankList?(options: {
    relationType: 'default' | 'all' | 'friend'; dataType: 0 | 1; rankType: 'day' | 'week' | 'month' | 'all';
    rankTitle?: string; suffix?: string; zoneId?: string; success?: () => void; fail?: (error: unknown) => void;
  }): void;
};

const douyinApi = (): DouyinRankApi | undefined => (globalThis as unknown as { tt?: DouyinRankApi }).tt;
const RANK_ZONE = 'default';
const RANK_TITLE = '经典杯 · 全服最高分';
const RANK_PERIOD = 'all' as const;

function call<T>(invoke: (done: (value: T) => void, fail: (error: unknown) => void) => void, timeoutMessage: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(timeoutMessage)), 8000);
    const done = (value: T) => { clearTimeout(timer); resolve(value); };
    const fail = (error: unknown) => { clearTimeout(timer); reject(new Error(errorText(error))); };
    try { invoke(done, fail); } catch { fail(null); }
  });
}

function errorText(error: unknown): string {
  const errMsg = typeof error === 'object' && error && 'errMsg' in error ? String((error as { errMsg?: unknown }).errMsg ?? '') : '';
  if (/not login/i.test(errMsg)) return '请先在抖音完成登录后再查看排行榜。';
  if (/rank list is showing/i.test(errMsg)) return '排行榜正在展示中。';
  if (/not supported|feature is not supported/i.test(errMsg)) return '当前抖音版本暂不支持排行榜。';
  return '暂时无法连接抖音排行榜，请稍后重试。';
}

/**
 * Douyin renders its own leaderboard UI (`tt.getImRankList`). The game keeps the same entry and
 * privacy confirmation, writes the local best with `tt.setImRankData`, then opens the native list.
 * Douyin's rank periods are day/week/month/all; `all` is used because the platform has no permanent榜.
 */
export class DouyinClassicLeaderboard implements ClassicLeaderboardService {
  readonly mode = 'native' as const;
  readonly platformName = '抖音';
  readonly periodLabel = '抖音总榜';
  static supported(): boolean { return typeof douyinApi()?.getImRankList === 'function'; }
  top(): Promise<ClassicRankEntry[]> { return Promise.reject(new Error('抖音排行榜由平台展示。')); }
  self(): Promise<ClassicRankScore | null> { return Promise.reject(new Error('抖音排行榜由平台展示。')); }
  async submit(score: number): Promise<void> {
    if (!Number.isSafeInteger(score) || score < 1) throw new Error('没有有效的可上榜成绩。');
    const api = douyinApi();
    if (!api?.setImRankData || !api.getImRankList) throw new Error('当前环境无法使用抖音排行榜。');
    await call<void>((done, fail) => {
      if (typeof api.login !== 'function') { done(); return; }
      api.login({ success: () => done(), fail });
    }, '连接抖音超时，请稍后重试。');
    await call<void>((done, fail) => {
      api.setImRankData!({
        dataType: 0, value: String(score), priority: 0, zoneId: RANK_ZONE,
        success: () => done(), fail,
      });
    }, '提交成绩超时，请稍后重试。');
    await call<void>((done, fail) => {
      api.getImRankList!({
        relationType: 'all', dataType: 0, rankType: RANK_PERIOD, rankTitle: RANK_TITLE,
        suffix: '分', zoneId: RANK_ZONE, success: () => done(), fail,
      });
    }, '打开排行榜超时，请稍后重试。');
  }
}
