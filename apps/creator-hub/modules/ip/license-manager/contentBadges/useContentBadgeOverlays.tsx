import type { ReactNode } from 'react';
import type { AgreementStatus } from '@rbx/client-content-licensing-api/v1';
import { BadgeContentType } from '@rbx/client-content-licensing-api/v1';
import type { RenderCollectibleTileOverlay } from '../agreements/components/CollectibleRevenueTargetGrid';
import ContentBadgeOverlay from './components/ContentBadgeOverlay';
import { useContentBadgesEnabled } from './hooks/useContentBadgesEnabled';

interface ContentBadgeOverlays {
  experienceOverlay?: ReactNode;
  renderCollectibleTileOverlay?: RenderCollectibleTileOverlay;
}

interface UseContentBadgeOverlaysParams {
  agreement: { id?: string | null; status?: AgreementStatus | null };
  /** The experience the agreement targets, when it has one. */
  universeId?: number;
}

/**
 * Badge overlays for each piece of content in an agreement's Creation details: the experience
 * tile, or each avatar item tile. Empty while badges are off.
 */
export const useContentBadgeOverlays = ({
  agreement,
  universeId,
}: UseContentBadgeOverlaysParams): ContentBadgeOverlays => {
  const isContentBadgesEnabled = useContentBadgesEnabled();
  const { id: agreementId, status } = agreement;
  if (!isContentBadgesEnabled || !agreementId || !status) {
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
