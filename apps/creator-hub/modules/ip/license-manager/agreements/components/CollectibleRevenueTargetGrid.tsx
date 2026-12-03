import type { ReactNode } from 'react';
import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import type { RevenueTargetResponse } from '@rbx/client-content-licensing-api/v1';
import { Link } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Skeleton } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useVisibleImpression } from '@modules/licenses/hooks/useVisibleImpression';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getBundleUrl, getCatalogUrl } from '@modules/miscellaneous/urls/www';
import CellError from '../../../components/error/CellError';
import { CollectibleItemTile } from '../../components/CollectibleItemTile';
import {
  LicenseManagerClickEvent,
  LicenseManagerImpressionEvent,
  useLicenseManagerLogger,
  useLicenseManagerLoggerLogOnce,
} from '../../utils/logger';
import useCollectibleMatchItemDetails from '../hooks/useCollectibleMatchItemDetails';
import { getCollectibleMatchPresentation } from '../utils/collectibleMatchPresentation';
import {
  getAgreementStatusAnalyticsValue,
  REVENUE_TARGET_GRID_IMPRESSION_VISIBILITY_THRESHOLD,
  type AgreementRevenueTargetAnalyticsContext,
} from '../utils/revenueTargetAnalytics';
import RevenueTargetTileImpression from './RevenueTargetTileImpression';

export type RenderCollectibleTileOverlay = (collectibleItemId: string) => ReactNode;

interface CollectibleRevenueTargetGridProps {
  analyticsContext: AgreementRevenueTargetAnalyticsContext;
  revenueTargets: RevenueTargetResponse[];
  /** Content laid over each item's thumbnail. */
  renderTileOverlay?: RenderCollectibleTileOverlay;
}

const COLLAPSED_REVENUE_TARGET_COUNT = 20;

const CollectibleRevenueTargetGrid = ({
  analyticsContext,
  revenueTargets,
  renderTileOverlay,
}: CollectibleRevenueTargetGridProps) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { logEvent } = useLicenseManagerLogger();
  const { logOnce } = useLicenseManagerLoggerLogOnce();
  const [isExpanded, setIsExpanded] = useState(false);
  const gridId = useId();
  const { agreementStatus, audience } = analyticsContext;
  const agreementStatusAnalyticsValue = getAgreementStatusAnalyticsValue(agreementStatus);
  const collectibleItemIds = useMemo(
    () => [
      ...new Set(
        revenueTargets
          .map(({ revenueTargetId }) => revenueTargetId?.trim())
          .filter((revenueTargetId): revenueTargetId is string => Boolean(revenueTargetId)),
      ),
    ],
    [revenueTargets],
  );
  const itemDetailsQuery = useCollectibleMatchItemDetails(collectibleItemIds);
  const resolvedItems = useMemo(
    () =>
      collectibleItemIds.flatMap((collectibleItemId, itemPosition) => {
        const details = itemDetailsQuery.data?.[collectibleItemId];
        return details == null ? [] : [{ collectibleItemId, details, itemPosition }];
      }),
    [collectibleItemIds, itemDetailsQuery.data],
  );
  const visibleCollectibleItemIds = isExpanded
    ? collectibleItemIds
    : collectibleItemIds.slice(0, COLLAPSED_REVENUE_TARGET_COUNT);
  const visibleResolvedItemCount = visibleCollectibleItemIds.filter(
    (collectibleItemId) => itemDetailsQuery.data?.[collectibleItemId] != null,
  ).length;
  const impressionDedupeKey = `${audience}:${agreementStatusAnalyticsValue}:${collectibleItemIds.join('|')}`;
  const logGridImpression = useCallback(() => {
    logOnce(
      LicenseManagerImpressionEvent.AgreementRevenueTargetGridImpressionEvent,
      {
        agreementStatus: agreementStatusAnalyticsValue,
        audience,
        displayedTargetCount: visibleResolvedItemCount,
        feature: 'avatarItemLicensing',
        featureFlagEnabled: true,
        returnedTargetCount: collectibleItemIds.length,
        targetType: 'avatarItem',
      },
      impressionDedupeKey,
    );
  }, [
    agreementStatusAnalyticsValue,
    audience,
    collectibleItemIds.length,
    visibleResolvedItemCount,
    impressionDedupeKey,
    logOnce,
  ]);
  const gridRef = useVisibleImpression<HTMLDivElement>(
    logGridImpression,
    itemDetailsQuery.isSuccess,
    REVENUE_TARGET_GRID_IMPRESSION_VISIBILITY_THRESHOLD,
  );

  useEffect(() => {
    const hasPartialResolutionFailure =
      itemDetailsQuery.isSuccess && resolvedItems.length < collectibleItemIds.length;
    if (!itemDetailsQuery.isError && !hasPartialResolutionFailure) {
      return;
    }

    logOnce(
      LicenseManagerImpressionEvent.AgreementRevenueTargetResolutionFailureImpressionEvent,
      {
        agreementStatus: agreementStatusAnalyticsValue,
        audience,
        displayedTargetCount: resolvedItems.length,
        feature: 'avatarItemLicensing',
        featureFlagEnabled: true,
        resolutionStage: 'collectibleDetails',
        returnedTargetCount: collectibleItemIds.length,
        targetType: 'avatarItem',
      },
      impressionDedupeKey,
    );
  }, [
    agreementStatusAnalyticsValue,
    audience,
    collectibleItemIds.length,
    resolvedItems.length,
    impressionDedupeKey,
    itemDetailsQuery.isError,
    itemDetailsQuery.isSuccess,
    logOnce,
  ]);

  if (collectibleItemIds.length === 0) {
    return null;
  }

  let items;
  if (itemDetailsQuery.isPending) {
    items = visibleCollectibleItemIds.map((collectibleItemId) => (
      <div key={collectibleItemId} className='flex flex-col gap-xsmall padding-small'>
        <div className='width-full aspect-1-1'>
          <Skeleton variant='square' width='100%' height='100%' animate />
        </div>
        <Skeleton variant='text' width='75%' animate />
        <Skeleton variant='text' width='50%' animate />
      </div>
    ));
  } else if (itemDetailsQuery.isError) {
    items = <CellError />;
  } else {
    items = visibleCollectibleItemIds.map((collectibleItemId) => {
      const itemPosition = collectibleItemIds.indexOf(collectibleItemId);
      const details = itemDetailsQuery.data?.[collectibleItemId];
      if (!details) {
        return (
          <div key={collectibleItemId} className='padding-small'>
            <CellError />
          </div>
        );
      }

      const presentation = getCollectibleMatchPresentation(details);
      const href =
        presentation.targetId == null
          ? undefined
          : presentation.isBundle
            ? getBundleUrl(presentation.targetId)
            : getCatalogUrl(presentation.targetId);
      const tileOverlay = renderTileOverlay?.(collectibleItemId);

      const tile = (
        <CollectibleItemTile
          thumbnailTargetId={presentation.thumbnailTargetId}
          itemType={presentation.isBundle ? 'bundle' : 'asset'}
          name={presentation.name ?? translate('Label.Unknown')}
          creatorDisplayName={presentation.creatorDisplayName}
          creatorHasVerifiedBadge={presentation.creatorHasVerifiedBadge}
          price={presentation.price}
          limitedType={presentation.isLimited ? 'limited' : undefined}
          href={href}
          onClick={
            href == null
              ? undefined
              : () =>
                  logEvent(LicenseManagerClickEvent.AgreementRevenueTargetTileClickEvent, {
                    agreementStatus: agreementStatusAnalyticsValue,
                    audience,
                    feature: 'avatarItemLicensing',
                    featureFlagEnabled: true,
                    itemPosition,
                    itemType: presentation.isBundle ? 'bundle' : 'asset',
                    targetType: 'avatarItem',
                  })
          }
          className='padding-small radius-small transition-colors hover:bg-shift-100 focus-visible:outline-focus'
        />
      );

      return (
        <RevenueTargetTileImpression
          key={collectibleItemId}
          analyticsContext={analyticsContext}
          dedupeKey={`${impressionDedupeKey}:${collectibleItemId}`}
          feature='avatarItemLicensing'
          itemPosition={itemPosition}
          itemType={presentation.isBundle ? 'bundle' : 'asset'}
          targetType='avatarItem'>
          {tileOverlay == null ? (
            tile
          ) : (
            <div className='relative'>
              {tile}
              <div className='absolute inset-[0] padding-small [pointer-events:none]'>
                <div className='relative width-full aspect-1-1'>{tileOverlay}</div>
              </div>
            </div>
          )}
        </RevenueTargetTileImpression>
      );
    });
  }

  const hasCollapsedItems = collectibleItemIds.length > COLLAPSED_REVENUE_TARGET_COUNT;

  return (
    <div className='flex width-full flex-col items-start gap-medium'>
      <div
        ref={gridRef}
        id={gridId}
        data-testid='collectible-revenue-target-grid'
        className='grid width-full gap-large items-start [grid-template-columns:repeat(auto-fill,minmax(min(100%,150px),1fr))] medium:[grid-template-columns:repeat(auto-fill,minmax(min(100%,180px),1fr))] large:[grid-template-columns:repeat(5,minmax(150px,1fr))] xxlarge:[grid-template-columns:repeat(10,minmax(150px,1fr))]'>
        {items}
      </div>
      {hasCollapsedItems && (
        <Link
          as='button'
          type='button'
          variant='Inline'
          color='Standard'
          underline='hover'
          className='width-fit text-label-medium'
          aria-controls={gridId}
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded((wasExpanded) => !wasExpanded)}>
          {isExpanded
            ? tPendingTranslation(
                'See less',
                'Action that collapses the Avatar items grid',
                translationKey('Action.SeeLess', TranslationNamespace.AgreementsManager),
              )
            : tPendingTranslation(
                'See more',
                'Action that expands the Avatar items grid',
                translationKey('Action.SeeMore', TranslationNamespace.AgreementsManager),
              )}
        </Link>
      )}
    </div>
  );
};

export default CollectibleRevenueTargetGrid;
