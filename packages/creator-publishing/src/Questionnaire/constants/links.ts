/* oxlint-disable typescript/no-unsafe-type-assertion -- Lifted verbatim from apps/creator-hub/modules/questionnaire during package extraction; pre-existing findings tracked for follow-up cleanup. */
import type { TRobloxEnvironment } from '@rbx/env-utils';
import { resolveUrl } from '@rbx/env-utils';
import { getBuildTarget } from '../../utils/buildTarget';

// Package-local copies of the creator-hub app link constants the questionnaire uses, so the module
// does not depend on `@modules/miscellaneous/*`. Values mirror the app.

// From `@modules/miscellaneous/urls/www` `getAppealsPortalUrl`.
export const getAppealsPortalUrl = (): string =>
  `https://www.${process.env.robloxSiteDomain}/report-appeals#`;

// From `@modules/experience-guidelines/hooks/useCreatorEligibility` `CONTENT_UNRATED`.
export const CONTENT_UNRATED = 'unrated';

// From `@modules/miscellaneous/common/constants/linkConstants` `ROBLOX_COMMUNITY_STANDARDS`.
export const ROBLOX_COMMUNITY_STANDARDS = resolveUrl(
  'robloxCommunityStandardsUrl',
  process.env.targetEnvironment as TRobloxEnvironment,
  getBuildTarget(),
);
