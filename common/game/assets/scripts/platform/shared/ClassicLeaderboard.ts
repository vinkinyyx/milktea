import { PlatformHost } from './PlatformHost';
import { DouyinClassicLeaderboard } from '../douyin/DouyinClassicLeaderboard';
import { TapClassicLeaderboard } from '../taptap/TapClassicLeaderboard';

export type ClassicRankScore = { rank: string; score: number };
export type ClassicRankEntry = ClassicRankScore & { name: string };

/** `list` renders platform rows in the game panel; `native` hands the leaderboard to the host UI. */
export type ClassicLeaderboardMode = 'list' | 'native';

export interface ClassicLeaderboardService {
  readonly mode: ClassicLeaderboardMode;
  top(): Promise<ClassicRankEntry[]>;
  self(): Promise<ClassicRankScore | null>;
  /** Writes the score. Native hosts also open their leaderboard as part of this call. */
  submit(score: number): Promise<void>;
}

export function createClassicLeaderboard(tapLeaderboardId: string | null | undefined): ClassicLeaderboardService | null {
  if (PlatformHost.isDouyin() && DouyinClassicLeaderboard.supported()) return new DouyinClassicLeaderboard();
  const id = typeof tapLeaderboardId === 'string' ? tapLeaderboardId.trim() : '';
  return id && TapClassicLeaderboard.supported() ? new TapClassicLeaderboard(id) : null;
}

export function classicLeaderboardUnavailableMessage(tapLeaderboardId: string | null | undefined): string {
  if (PlatformHost.isDouyin()) return '请在最新版抖音客户端查看排行榜。';
  if (typeof tapLeaderboardId === 'string' && tapLeaderboardId.trim()) return '请在支持排行榜的 TapTap 客户端查看。';
  return '全服排行榜尚未开放。';
}
