import { RAQIV2AdFormat, RAQIV2Dimension } from '@rbx/creator-analytics/configured';
import type { SpecOverride } from '@modules/experience-analytics-shared/utils/computeRAQIV2SpecOverride';

// Keep totals and breakdowns on the same public formats until interstitial reporting launches.
export const OverviewAdFormatIntersectFilter = {
  intersect: [
    {
      dimension: RAQIV2Dimension.AdFormat,
      values: [
        RAQIV2AdFormat.ImmersiveVideo,
        RAQIV2AdFormat.ImmersiveDisplay,
        RAQIV2AdFormat.ImmersivePortal,
        RAQIV2AdFormat.RewardedVideo,
      ],
    },
  ],
} as const satisfies SpecOverride['filter'];

export const ImmersiveAdFormatIntersectFilter = {
  intersect: [
    {
      dimension: RAQIV2Dimension.AdFormat,
      values: [
        RAQIV2AdFormat.ImmersiveVideo,
        RAQIV2AdFormat.ImmersiveDisplay,
        RAQIV2AdFormat.ImmersivePortal,
      ],
    },
  ],
} as const satisfies SpecOverride['filter'];

export const RewardedVideoAdFormatIntersectFilter: SpecOverride['filter'] = {
  intersect: [
    {
      dimension: RAQIV2Dimension.AdFormat,
      values: [RAQIV2AdFormat.RewardedVideo],
    },
  ],
} as const satisfies SpecOverride['filter'];

export default {
  ImmersiveAdFormatIntersectFilter,
  RewardedVideoAdFormatIntersectFilter,
};
