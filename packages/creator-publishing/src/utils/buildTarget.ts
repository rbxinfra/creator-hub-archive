import type { TBuildTarget } from '@rbx/env-utils';

/** The host's build-time `buildTarget`, or `global` when it is missing or unknown. */
export const getBuildTarget = (): TBuildTarget =>
  process.env.buildTarget === 'luobu' ? 'luobu' : 'global';
