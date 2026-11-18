import { PlatformHost } from './PlatformHost';

export type ClassicRankScore = { rank: string; score: number };
export type ClassicRankEntry = ClassicRankScore & { name: string };

/** `list` renders platform rows in the game panel; `native` hands the leaderboard to the host UI. */
export type ClassicLeaderboardMode = 'list' | 'native';

export interface ClassicLeaderboardService {
  readonly mode: ClassicLeaderboardMode;
  readonly platformName: string;
  readonly periodLabel: string;
  top(): Promise<ClassicRankEntry[]>;
  self(): Promise<ClassicRankScore | null>;
  /** Writes the score. Native hosts also open their leaderboard as part of this call. */
  submit(score: number): Promise<void>;
}

export function createClassicLeaderboard(): ClassicLeaderboardService | null {
  return PlatformHost.adapter()?.leaderboard?.() ?? null;
}

export function classicLeaderboardUnavailableMessage(): string {
  return PlatformHost.adapter()?.leaderboardUnavailableMessage?.() ?? '全服排行榜尚未开放。';
}
