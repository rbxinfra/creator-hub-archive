import type { FunctionComponent, ReactNode } from 'react';
import { AgreementStatus, type RevenueTargetResponse } from '@rbx/client-content-licensing-api/v1';
import { Alert, Button, ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Typography } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import type {
  AgreementRevenueTargetAnalyticsContext,
  AgreementRevenueTargetsAudience,
  AgreementRevenueTargetsDisplayState,
} from '../utils/revenueTargetAnalytics';
import CollectibleRevenueTargetGrid, {
  type RenderCollectibleTileOverlay,
} from './CollectibleRevenueTargetGrid';

interface MarketplaceAgreementRevenueTargetsContentProps {
  agreementStatus?: AgreementStatus;
  analyticsContext: AgreementRevenueTargetAnalyticsContext;
  audience: AgreementRevenueTargetsAudience;
  displayState: AgreementRevenueTargetsDisplayState;
  /** Badge-only agreements cover one existing item, so the creator can't publish under them. */
  isBadgeOnly?: boolean;
  maxRevenueTargets?: number;
  renderTileOverlay?: RenderCollectibleTileOverlay;
  revenueTargets: RevenueTargetResponse[];
}

const MAX_AVATAR_ITEMS_PER_LICENSE = 100;

const MarketplaceAgreementRevenueTargetsContent: FunctionComponent<
  MarketplaceAgreementRevenueTargetsContentProps
> = ({
  agreementStatus,
  analyticsContext,
  audience,
  displayState,
  isBadgeOnly = false,
  maxRevenueTargets,
  renderTileOverlay,
  revenueTargets,
}) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const maxAvatarItemsPerLicense = maxRevenueTargets ?? MAX_AVATAR_ITEMS_PER_LICENSE;
  const renderSectionContent = (content: ReactNode) => (
    <section className='flex flex-col gap-medium'>
      <Typography variant='h6'>{translate('Label.AvatarItems')}</Typography>
      <span className='[display:contents]'>{content}</span>
    </section>
  );

  if (displayState === 'invalidStatus' || displayState === 'error') {
    return renderSectionContent(
      <Alert
        className='self-start !width-fit max-width-full'
        severity='Error'
        variant='Feedback'
        hasCloseAffordance={false}>
        {translate('Error.LoadingData')}
      </Alert>,
    );
  }

  if (displayState === 'awaitingDecision') {
    return renderSectionContent(
      <Typography variant='body1'>
        {audience === 'creator'
          ? tPendingTranslation(
              'If your license request is approved, you can publish up to {maxValue} avatar items.',
              'Description shown to creators in the creation details section while their Avatar Marketplace license request is awaiting rights holder acceptance.',
              translationKey(
                'Description.InquiredMarketplaceSalesCreator',
                TranslationNamespace.AgreementsManager,
              ),
              { maxValue: String(maxAvatarItemsPerLicense) },
            )
          : tPendingTranslation(
              'If you accept this license request, then the creator can publish up to {maxValue} avatar items using this license.',
              'Description shown to rights holders in the creation details section while an Avatar Marketplace license request awaits their acceptance.',
              translationKey(
                'Description.InquiredMarketplaceSalesIph',
                TranslationNamespace.AgreementsManager,
              ),
              { maxValue: String(maxAvatarItemsPerLicense) },
            )}
      </Typography>,
    );
  }

  if (displayState === 'loading') {
    return renderSectionContent(
      <div className='flex justify-center padding-large'>
        <ProgressCircle
          variant='Indeterminate'
          ariaLabel={translate('Label.Loading')}
          size='Medium'
        />
      </div>,
    );
  }

  const canAttachLicense =
    agreementStatus === AgreementStatus.Pending ||
    agreementStatus === AgreementStatus.Disputed ||
    agreementStatus === AgreementStatus.Unsuccessful ||
    agreementStatus === AgreementStatus.Active ||
    agreementStatus === AgreementStatus.Accepted ||
    agreementStatus === AgreementStatus.ConditionalOffer;
  const canCreatorPublishAvatarItems =
    !isBadgeOnly &&
    audience === 'creator' &&
    (agreementStatus === AgreementStatus.Accepted || agreementStatus === AgreementStatus.Active);
  const canShowEmptyState =
    canCreatorPublishAvatarItems || (audience === 'iph' && canAttachLicense);
  const shouldShowPublishButton =
    canCreatorPublishAvatarItems && revenueTargets.length < maxAvatarItemsPerLicense;
  const creatorPublishingGuidance = canCreatorPublishAvatarItems ? (
    <div className='flex flex-col items-start gap-medium'>
      <Typography variant='body1'>
        {tPendingTranslation(
          'You can publish up to {maxValue} avatar items using this license.',
          'Description shown to creators in the creation details section for an accepted or active Marketplace license agreement.',
          translationKey(
            'Description.AvatarItemsPublishingLimitWithValue',
            TranslationNamespace.AgreementsManager,
          ),
          { maxValue: String(maxAvatarItemsPerLicense) },
        )}
      </Typography>
      {shouldShowPublishButton && (
        <Button
          as='a'
          href={dashboard.getUrl(undefined, undefined, 'AvatarItems')}
          target='_blank'
          rel='noopener noreferrer'
          variant='Standard'
          size='Medium'
          className='width-fit'>
          {tPendingTranslation(
            'Publish',
            'Action that opens Avatar item publishing from an active Marketplace license agreement.',
            translationKey('Action.PublishAvatarItem', TranslationNamespace.AgreementsManager),
          )}
        </Button>
      )}
    </div>
  ) : null;

  if (displayState === 'empty' && canShowEmptyState) {
    return audience === 'creator'
      ? renderSectionContent(creatorPublishingGuidance)
      : renderSectionContent(
          <Typography variant='body1'>
            {tPendingTranslation(
              'No creations yet. When the creator publishes an avatar item using this license, it will show up here.',
              'Description shown to rights holders in the creation details section on the license agreement details page if the creator has not yet attached this license to any newly-published avatar items.',
              translationKey(
                'Description.NoAvatarItemsYetIph',
                TranslationNamespace.AgreementsManager,
              ),
            )}
          </Typography>,
        );
  }

  const isClosedAgreement =
    agreementStatus === AgreementStatus.Cancelled || agreementStatus === AgreementStatus.Archived;
  // Ending a badge-only agreement leaves its item on sale.
  const isInactiveAgreement =
    !isBadgeOnly &&
    (agreementStatus === AgreementStatus.Expired || agreementStatus === AgreementStatus.Terminated);

  return renderSectionContent(
    <>
      {isClosedAgreement && (
        <Alert
          className='self-start !width-fit max-width-full'
          severity='Error'
          variant='Feedback'
          hasCloseAffordance={false}>
          {agreementStatus === AgreementStatus.Cancelled
            ? tPendingTranslation(
                'This license request or agreement was cancelled. No additional avatar items can be attached to it.',
                'Description shown in Marketplace creation details for a cancelled license agreement.',
                translationKey(
                  'Description.CancelledMarketplaceSales',
                  TranslationNamespace.AgreementsManager,
                ),
              )
            : tPendingTranslation(
                'This license request or agreement was archived.',
                'Description shown in Marketplace creation details for an archived license agreement.',
                translationKey(
                  'Description.ArchivedMarketplaceSales',
                  TranslationNamespace.AgreementsManager,
                ),
              )}
        </Alert>
      )}

      {isInactiveAgreement && (
        <Alert
          className='self-start !width-fit max-width-full'
          severity='Error'
          variant='Feedback'
          hasCloseAffordance={false}>
          {revenueTargets.length > 0
            ? tPendingTranslation(
                'This license agreement is no longer active. The following avatar items have been taken off-sale.',
                'Notice shown above avatar items in the creation details section when their Avatar Marketplace license agreement has expired or terminated.',
                translationKey(
                  'Description.NoLongerActiveMarketplaceSales',
                  TranslationNamespace.AgreementsManager,
                ),
              )
            : tPendingTranslation(
                'This license agreement ended without having any avatar items attached to it.',
                'Notice shown in the creation details section when an Avatar Marketplace license agreement expired or terminated without any avatar items attached.',
                translationKey(
                  'Description.InactiveMarketplaceSalesWithoutItems',
                  TranslationNamespace.AgreementsManager,
                ),
              )}
        </Alert>
      )}

      {creatorPublishingGuidance}

      {revenueTargets.length > 0 && (
        <CollectibleRevenueTargetGrid
          analyticsContext={analyticsContext}
          renderTileOverlay={renderTileOverlay}
          revenueTargets={revenueTargets}
        />
      )}
    </>,
  );
};

export default MarketplaceAgreementRevenueTargetsContent;
