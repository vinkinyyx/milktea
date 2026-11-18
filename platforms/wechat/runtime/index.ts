import type { PlatformAdapter } from '../shared/PlatformAdapter';

export function createPlatform(): PlatformAdapter {
  return {
    id: 'wechat',
    matchesHost: () => false,
  };
}
