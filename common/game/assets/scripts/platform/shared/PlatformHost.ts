import { activePlatforms } from './ActivePlatforms';
import type { PlatformAdapter, SyncStorageApi } from './PlatformAdapter';

export class PlatformHost {
  static adapter(): PlatformAdapter | undefined {
    return activePlatforms.find(platform => platform.matchesHost());
  }

  static minigameStorage(): SyncStorageApi | null {
    return PlatformHost.adapter()?.storage?.() ?? null;
  }
}
