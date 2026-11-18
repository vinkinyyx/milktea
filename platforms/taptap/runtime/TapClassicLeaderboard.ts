import type { ClassicLeaderboardService, ClassicRankEntry, ClassicRankScore } from '../shared/ClassicLeaderboard';

type Callback<T> = { onSuccess: (value: T) => void; onFailure: (code: number) => void };
type TapScore = { rank?: number; rankDisplay?: string; score?: number; user?: { name?: string } };
type TapSubmitItem = { leaderboardId?: string; scoreResult?: { rawScore?: number } };
type TapLeaderboardManager = {
  loadLeaderboardScores(options: { leaderboardId: string; collection: 'public'; maxSize: number; callback: Callback<{ scores?: TapScore[] }> }): void;
  loadCurrentPlayerLeaderboardScore(options: { leaderboardId: string; collection: 'public'; callback: Callback<({ currentUserScore?: TapScore } & TapScore) | null> }): void;
  submitScores(options: { scores: { leaderboardId: string; score: number }[]; callback: Callback<{ results?: TapSubmitItem[] }> }): void;
};

const tapApi = () => (globalThis as { tap?: { getLeaderboardManager?: () => TapLeaderboardManager } }).tap;

function positiveInteger(value: unknown): number | null {
  const number = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  return typeof number === 'number' && Number.isSafeInteger(number) && number > 0 ? number : null;
}

function rankScore(row?: TapScore | null): ClassicRankScore | null {
  const score = positiveInteger(row?.score);
  if (!row || score === null) return null;
  const rank = typeof row.rankDisplay === 'string' && /^\d{1,12}\+?$/.test(row.rankDisplay)
    ? row.rankDisplay : Number.isSafeInteger(row.rank) && row.rank! > 0 ? String(row.rank) : '';
  return rank ? { rank, score } : null;
}

export class TapClassicLeaderboard implements ClassicLeaderboardService {
  readonly mode = 'list' as const;
  readonly platformName = 'TapTap';
  readonly periodLabel = '永久榜';
  constructor(private readonly leaderboardId: string) {}

  static supported(): boolean { return typeof tapApi()?.getLeaderboardManager === 'function'; }

  async top(): Promise<ClassicRankEntry[]> {
    const value = await this.call<{ scores?: TapScore[] }>((manager, callback) => manager.loadLeaderboardScores({
      leaderboardId: this.leaderboardId, collection: 'public', maxSize: 10, callback,
    }));
    if (!Array.isArray(value?.scores)) throw new Error('排行榜返回的数据不完整。');
    const entries: ClassicRankEntry[] = [];
    value.scores.slice(0, 10).forEach((row, index) => {
      const score = positiveInteger(row?.score);
      if (score === null) return;
      const rank = typeof row?.rankDisplay === 'string' && /^\d{1,12}\+?$/.test(row.rankDisplay)
        ? row.rankDisplay : Number.isSafeInteger(row?.rank) && row.rank! > 0 ? String(row.rank) : String(index + 1);
      const name = typeof row.user?.name === 'string' ? row.user.name.replace(/[\r\n\t]/g, ' ').trim() : '';
      entries.push({ rank, score, name: Array.from(name).slice(0, 14).join('') || 'TapTap 玩家' });
    });
    if (!entries.length && value.scores.length) throw new Error('排行榜返回的成绩无效。');
    return entries;
  }

  async self(): Promise<ClassicRankScore | null> {
    const value = await this.call<({ currentUserScore?: TapScore } & TapScore) | null>((manager, callback) => manager.loadCurrentPlayerLeaderboardScore({
      leaderboardId: this.leaderboardId, collection: 'public', callback,
    }));
    return rankScore(value?.currentUserScore ?? value);
  }

  async submit(score: number): Promise<void> {
    if (!Number.isSafeInteger(score) || score < 1) throw new Error('没有有效的可上榜成绩。');
    const value = await this.call<{ results?: unknown }>((manager, callback) => manager.submitScores({
      scores: [{ leaderboardId: this.leaderboardId, score }], callback,
    }));
    const items = Array.isArray(value?.results) ? value.results as TapSubmitItem[] : [];
    const matches = items.filter(item => item?.leaderboardId === this.leaderboardId);
    const raw = matches.length === 1 ? matches[0].scoreResult?.rawScore : undefined;
    if (matches.length !== 1 || typeof raw !== 'number' || !Number.isSafeInteger(raw) || raw < score) {
      throw new Error('平台暂未确认成绩，请刷新榜单核对，或稍后重试。');
    }
  }

  private call<T>(invoke: (manager: TapLeaderboardManager, callback: Callback<T>) => void): Promise<T> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('连接 TapTap 超时，请稍后重试。')), 8000);
      const fail = (message: string) => { clearTimeout(timeout); reject(new Error(message)); };
      try {
        const manager = tapApi()?.getLeaderboardManager?.();
        if (!manager) { fail('当前环境无法使用 TapTap 排行榜。'); return; }
        invoke(manager, {
          onSuccess: value => { clearTimeout(timeout); resolve(value); },
          onFailure: code => fail(code === 500001 || code === 500002
            ? '榜单暂不可用，请检查配置或测试资格。'
            : '暂时无法连接排行榜，请检查网络和 TapTap 登录状态后重试。'),
        });
      } catch { fail('当前环境无法使用 TapTap 排行榜。'); }
    });
  }
}
