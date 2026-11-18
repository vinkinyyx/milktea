import type { PlatformAdapter } from './PlatformAdapter';

// Creator editor and Web use the shared runtime. Platform builds replace this file in staging.
export const activePlatforms: readonly PlatformAdapter[] = [];
