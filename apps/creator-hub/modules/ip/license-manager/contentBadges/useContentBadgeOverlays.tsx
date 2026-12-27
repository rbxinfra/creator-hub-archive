import type { ReactNode } from 'react';
import type { AgreementStatus, LicenseType } from '@rbx/client-content-licensing-api/v1';
import { BadgeContentType } from '@rbx/client-content-licensing-api/v1';
import type { RenderCollectibleTileOverlay } from '../agreements/components/CollectibleRevenueTargetGrid';
import ContentBadgeOverlay from './components/ContentBadgeOverlay';
import { licenseSupportsBadges } from './contentBadges';
import { useContentBadgesEnabled } from './hooks/useContentBadgesEnabled';

interface ContentBadgeOverlays {
  experienceOverlay?: ReactNode;
  renderCollectibleTileOverlay?: RenderCollectibleTileOverlay;
}

interface UseContentBadgeOverlaysParams {
  agreement: {
    id?: string | null;
    status?: AgreementStatus | null;
    license?: { licenseType?: LicenseType | null } | null;
  };
  /** Effective license type when resolved separately from the agreement. */
  licenseType?: LicenseType | null;
  /** The experience the agreement targets, when it has one. */
  universeId?: number;
}

/**
 * Badge overlays for each piece of content in an agreement's Creation details: the experience
 * tile, or each avatar item tile. Empty while badges are off or don't apply to the license type.
 */
export const useContentBadgeOverlays = ({
  agreement,
  licenseType,
  universeId,
}: UseContentBadgeOverlaysParams): ContentBadgeOverlays => {
  const isContentBadgesEnabled = useContentBadgesEnabled();
  const { id: agreementId, status } = agreement;
  const resolvedLicenseType = licenseType ?? agreement.license?.licenseType;
  if (
    !isContentBadgesEnabled ||
    !agreementId ||
    !status ||
    !licenseSupportsBadges(resolvedLicenseType)
  ) {
    return {};
  }

  return {
    experienceOverlay: universeId ? (
      <ContentBadgeOverlay
        agreementId={agreementId}
        agreementStatus={status}
        contentType={BadgeContentType.Universe}
        contentId={universeId.toString()}
      />
    ) : undefined,
    renderCollectibleTileOverlay: (collectibleItemId) => (
      <ContentBadgeOverlay
        agreementId={agreementId}
        agreementStatus={status}
        contentType={BadgeContentType.Collectible}
        contentId={collectibleItemId}
      />
    ),
  };
};
