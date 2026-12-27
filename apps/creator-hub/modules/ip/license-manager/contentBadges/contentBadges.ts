import type {
  ContentBadgeResponse,
  HydratedListAgreementResponse,
} from '@rbx/client-content-licensing-api/v1';
import {
  AgreementStatus,
  Badge,
  BadgeContentType,
  LicenseType,
} from '@rbx/client-content-licensing-api/v1';
import { AgreementFilterKeys } from '../agreements/utils/constants';

/** Display order for badges, most prominent first. */
const BADGE_ORDER: readonly Badge[] = [Badge.Official, Badge.Licensed];

const sortBadges = (badges: Iterable<Badge>): Badge[] => {
  const included = new Set(badges);
  return BADGE_ORDER.filter((badge) => included.has(badge));
};

/** In-game sales cover passes and dev products rather than the experience, so badges don't apply yet. */
export const licenseSupportsBadges = (licenseType: LicenseType | null | undefined) =>
  licenseType !== LicenseType.CollaborationInExperienceSale;

/** Badges can be changed only while an eligible agreement is active. */
export const canBadgeAgreement = (
  status: AgreementStatus | null | undefined,
  licenseType?: LicenseType | null,
) => status === AgreementStatus.Active && licenseSupportsBadges(licenseType);

/** Agreements pending activation list the badges they'll show once active, so offers show what's included. */
export const listsAgreementBadges = (
  status: AgreementStatus | null | undefined,
  licenseType?: LicenseType | null,
) =>
  licenseSupportsBadges(licenseType) &&
  (canBadgeAgreement(status, licenseType) ||
    status === AgreementStatus.Pending ||
    status === AgreementStatus.Accepted);

/** Badges don't apply to requests yet, so that tab leaves out the Badge column. */
export const hasBadgeColumn = (tab: string | undefined) => tab !== AgreementFilterKeys.Requests;

/** Badges content shows when the IP holder hasn't chosen any. */
export const getDefaultBadges = (contentType: BadgeContentType): Badge[] =>
  contentType === BadgeContentType.Collectible ? [Badge.Licensed] : [];

const isSameContent = (
  contentBadge: ContentBadgeResponse,
  contentType: BadgeContentType,
  contentId: string,
) =>
  contentBadge.contentType === contentType &&
  contentBadge.contentId?.toLowerCase() === contentId.toLowerCase();

/**
 * Badges a piece of content shows, most prominent first: the IP holder's choice when stored (empty
 * means no badge), otherwise the defaults.
 */
export const getContentBadges = (
  contentBadges: ContentBadgeResponse[] | undefined,
  contentType: BadgeContentType,
  contentId: string,
): Badge[] => {
  const stored = contentBadges?.find((contentBadge) =>
    isSameContent(contentBadge, contentType, contentId),
  );
  return stored ? sortBadges(stored.badges ?? []) : getDefaultBadges(contentType);
};

export interface AgreementBadgeCount {
  badge: Badge;
  count: number;
}

/**
 * How many of an agreement's creations show each badge, most prominent first, leaving out badges
 * none show. The counts cover stored badges only, so avatar items without one are added as
 * Licensed. Undefined when the list response is missing a count this needs.
 */
export const getAgreementBadgeCounts = (
  agreement: Pick<
    HydratedListAgreementResponse,
    'license' | 'revenueTargetCounts' | 'contentBadgeCounts'
  >,
): AgreementBadgeCount[] | undefined => {
  if (!licenseSupportsBadges(agreement.license?.licenseType)) {
    return undefined;
  }

  const { contentBadgeCounts } = agreement;
  const isMarketplaceSale = agreement.license?.licenseType === LicenseType.MarketplaceSale;
  const avatarItemCount = agreement.revenueTargetCounts?.revenueTargetsCount;
  if (!contentBadgeCounts || (isMarketplaceSale && avatarItemCount == null)) {
    return undefined;
  }

  const officialCount = contentBadgeCounts.officialCount ?? 0;
  const licensedCount = contentBadgeCounts.licensedCount ?? 0;
  const storedCount = officialCount + licensedCount + (contentBadgeCounts.noBadgeCount ?? 0);
  const unsetAvatarItemCount = isMarketplaceSale
    ? Math.max(0, (avatarItemCount ?? 0) - storedCount)
    : 0;
  const countsByBadge: Record<Badge, number> = {
    [Badge.Official]: officialCount,
    [Badge.Licensed]: licensedCount + unsetAvatarItemCount,
  };
  return BADGE_ORDER.map((badge) => ({ badge, count: countsByBadge[badge] })).filter(
    ({ count }) => count > 0,
  );
};
