import type { FunctionComponent } from 'react';
import { useEffect, useMemo } from 'react';
import { AgreementStatus, RevenueTargetType } from '@rbx/client-content-licensing-api/v1';
import { LicenseManagerImpressionEvent, useLicenseManagerLoggerLogOnce } from '../../utils/logger';
import { useGetRevenueTargetsByAgreement } from '../hooks/useGetRevenueTargetsByAgreement';
import {
  getAgreementStatusAnalyticsValue,
  type AgreementRevenueTargetsAudience,
  type AgreementRevenueTargetsDisplayState,
  type AgreementRevenueTargetsFeature,
} from '../utils/revenueTargetAnalytics';
import type { RenderCollectibleTileOverlay } from './CollectibleRevenueTargetGrid';
import InGameAgreementRevenueTargetsContent from './InGameAgreementRevenueTargetsContent';
import MarketplaceAgreementRevenueTargetsContent from './MarketplaceAgreementRevenueTargetsContent';

interface AgreementRevenueTargetsSectionProps {
  agreementId?: string;
  agreementStatus?: AgreementStatus;
  audience: AgreementRevenueTargetsAudience;
  isBadgeOnly?: boolean;
  marketplaceEmptyStateAudience?: 'creator' | 'iph';
  maxRevenueTargets?: number;
  renderCollectibleTileOverlay?: RenderCollectibleTileOverlay;
  showMonetizationLinks?: boolean;
  universeId?: number;
}

/** Fetches and displays agreement revenue targets on either agreement details surface. */
const AgreementRevenueTargetsSection: FunctionComponent<AgreementRevenueTargetsSectionProps> = ({
  agreementId,
  agreementStatus,
  audience,
  isBadgeOnly = false,
  marketplaceEmptyStateAudience,
  maxRevenueTargets,
  renderCollectibleTileOverlay,
  showMonetizationLinks = false,
  universeId,
}) => {
  const { logOnce } = useLicenseManagerLoggerLogOnce();
  const feature: AgreementRevenueTargetsFeature =
    marketplaceEmptyStateAudience == null ? 'inGameSalesLicensing' : 'avatarItemLicensing';
  const isMarketplaceAwaitingDecision =
    marketplaceEmptyStateAudience != null &&
    (agreementStatus === AgreementStatus.Inquired || agreementStatus === AgreementStatus.Draft);
  const isInvalidMarketplaceStatus =
    marketplaceEmptyStateAudience != null &&
    (agreementStatus == null ||
      agreementStatus === AgreementStatus.None ||
      agreementStatus === AgreementStatus.Invalid);
  const revenueTargetsQuery = useGetRevenueTargetsByAgreement({
    agreementId,
    enabled: !isMarketplaceAwaitingDecision && !isInvalidMarketplaceStatus,
  });
  const { collectibles, developerProducts, gamePasses } = useMemo(() => {
    const revenueTargets = revenueTargetsQuery.data ?? [];
    return {
      collectibles: revenueTargets.filter(
        ({ revenueTargetType }) => revenueTargetType === RevenueTargetType.Collectible,
      ),
      developerProducts: revenueTargets.filter(
        ({ revenueTargetType }) => revenueTargetType === RevenueTargetType.DeveloperProduct,
      ),
      gamePasses: revenueTargets.filter(
        ({ revenueTargetType }) => revenueTargetType === RevenueTargetType.GamePass,
      ),
    };
  }, [revenueTargetsQuery.data]);
  const isClosedMarketplaceAgreement =
    marketplaceEmptyStateAudience != null &&
    (agreementStatus === AgreementStatus.Cancelled || agreementStatus === AgreementStatus.Archived);
  const isInactiveMarketplaceAgreement =
    marketplaceEmptyStateAudience != null &&
    (agreementStatus === AgreementStatus.Expired || agreementStatus === AgreementStatus.Terminated);
  const gridAnalyticsContext = useMemo(
    () => ({ agreementStatus, audience }),
    [agreementStatus, audience],
  );
  const displayState: AgreementRevenueTargetsDisplayState = (() => {
    if (isInvalidMarketplaceStatus) {
      return 'invalidStatus';
    }
    if (isMarketplaceAwaitingDecision) {
      return 'awaitingDecision';
    }
    if (revenueTargetsQuery.isPending) {
      return 'loading';
    }
    if (revenueTargetsQuery.isError) {
      return 'error';
    }
    if (revenueTargetsQuery.data?.length === 0) {
      if (isInactiveMarketplaceAgreement) {
        return 'inactiveEmpty';
      }
      if (isClosedMarketplaceAgreement) {
        return 'closedEmpty';
      }
      return 'empty';
    }
    if (isInactiveMarketplaceAgreement) {
      return 'inactiveWithItems';
    }
    if (isClosedMarketplaceAgreement) {
      return 'closedWithItems';
    }
    return 'items';
  })();
  const agreementStatusAnalyticsValue = getAgreementStatusAnalyticsValue(agreementStatus);

  useEffect(() => {
    if (displayState === 'loading') {
      return;
    }

    const analyticsParameters = {
      agreementStatus: agreementStatusAnalyticsValue,
      audience,
      avatarItemTargetCount: collectibles.length,
      developerProductTargetCount: developerProducts.length,
      displayState,
      feature,
      featureFlagEnabled: true,
      gamePassTargetCount: gamePasses.length,
      returnedTargetCount: revenueTargetsQuery.data?.length ?? 0,
    };
    const dedupeKey = `${agreementId ?? 'missing'}:${audience}:${feature}:${displayState}`;

    logOnce(
      LicenseManagerImpressionEvent.AgreementRevenueTargetsSectionImpressionEvent,
      analyticsParameters,
      dedupeKey,
    );
    if (displayState === 'error') {
      logOnce(
        LicenseManagerImpressionEvent.AgreementRevenueTargetResolutionFailureImpressionEvent,
        { ...analyticsParameters, resolutionStage: 'listRevenueTargets' },
        dedupeKey,
      );
    }
  }, [
    agreementId,
    agreementStatusAnalyticsValue,
    audience,
    collectibles.length,
    developerProducts.length,
    displayState,
    feature,
    gamePasses.length,
    logOnce,
    revenueTargetsQuery.data?.length,
  ]);

  if (marketplaceEmptyStateAudience != null) {
    return (
      <MarketplaceAgreementRevenueTargetsContent
        agreementStatus={agreementStatus}
        analyticsContext={gridAnalyticsContext}
        audience={marketplaceEmptyStateAudience}
        displayState={displayState}
        isBadgeOnly={isBadgeOnly}
        maxRevenueTargets={maxRevenueTargets}
        renderTileOverlay={renderCollectibleTileOverlay}
        revenueTargets={collectibles}
      />
    );
  }

  return (
    <InGameAgreementRevenueTargetsContent
      agreementStatus={agreementStatus}
      analyticsContext={gridAnalyticsContext}
      audience={audience}
      developerProducts={developerProducts}
      displayState={displayState}
      gamePasses={gamePasses}
      showMonetizationLinks={showMonetizationLinks}
      universeId={universeId}
    />
  );
};

export default AgreementRevenueTargetsSection;
