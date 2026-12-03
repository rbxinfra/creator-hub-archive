import { useCallback, useMemo, type FunctionComponent, type ReactNode } from 'react';
import {
  AgreementCandidateType,
  LicenseType,
  type AgreementCandidateResponse,
  type AgreementResponse,
  type IndexedAgreementCandidateResponse,
  type LicenseResponse,
} from '@rbx/client-content-licensing-api/v1';
import { useTranslation, useTranslationWithNamespace } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import type { GridListView } from '@modules/licenses/components/GridListViewToggle';
import { Link } from '@modules/miscellaneous/components';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getBundleUrl, getCatalogUrl } from '@modules/miscellaneous/urls/www';
import { CollectibleItemTile } from '../../components/CollectibleItemTile';
import { KeyValuePair, KeyValuePairContainer } from '../../components/KeyValuePair';
import { IP_LISTINGS_HREF } from '../../urls';
import { LicenseManagerClickEvent, useLicenseManagerLogger } from '../../utils/logger';
import useCollectibleMatchItemDetails from '../hooks/useCollectibleMatchItemDetails';
import { isLicenseCompatibleWithCollectible } from '../utils/collectibleLicenseCompatibility';
import { getCollectibleMatchPresentation } from '../utils/collectibleMatchPresentation';
import {
  getCreatorEarningsBucketLabel,
  getCreatorEarningsLabel,
} from '../utils/creatorEarningsBucketPresentation';
import MatchOfferPanelContent, {
  type MatchOfferPanelConfiguration,
} from './MatchOfferPanelContent';

type CollectibleMatchCandidate = AgreementCandidateResponse &
  Pick<
    IndexedAgreementCandidateResponse,
    'candidateContentCreatorType' | 'creatorEarningsBucket' | 'priceRobux'
  >;

interface CollectibleMatchOfferPanelContentProps {
  candidate: CollectibleMatchCandidate;
  onSuccess: (agreement: AgreementResponse) => void;
  onBack: () => void;
  onClose: () => void;
  onPanelStateChange?: (state: 'loading' | 'ready' | 'error') => void;
  source?: 'sidebar' | 'detailsView';
  entrySource?: 'sidebar' | 'deepLink';
  sourceView?: GridListView;
}

const COLLECTIBLE_MATCH_OFFER_CONFIGURATION: MatchOfferPanelConfiguration = {
  applicableLicenseType: LicenseType.MarketplaceSale,
  allowConditionalOffers: false,
  allowRevenueSharing: false,
  allowChangeRequests: false,
  showLicenseDauAndMaturityMetadata: false,
};

const CollectibleMatchOfferPanelContent: FunctionComponent<
  CollectibleMatchOfferPanelContentProps
> = ({
  candidate,
  onSuccess,
  onBack,
  onClose,
  onPanelStateChange,
  source = 'sidebar',
  entrySource,
  sourceView,
}) => {
  const translation = useTranslation();
  const { tPendingTranslation, tPendingHtmlTranslation } = useTranslationWrapper(translation);
  const { translate: translateControls } = useTranslationWithNamespace(
    TranslationNamespace.Controls,
  );
  const { logEvent } = useLicenseManagerLogger();
  const collectibleItemId = candidate.candidateId;
  const collectibleItemIds = useMemo(
    () => (collectibleItemId ? [collectibleItemId] : []),
    [collectibleItemId],
  );
  const itemDetailsRequest = useCollectibleMatchItemDetails(collectibleItemIds);
  const details = collectibleItemId ? itemDetailsRequest.data?.[collectibleItemId] : undefined;
  const presentation = useMemo(
    () =>
      details
        ? getCollectibleMatchPresentation(
            details,
            candidate.candidateContentCreatorType ?? undefined,
            candidate.priceRobux,
          )
        : undefined,
    [candidate.candidateContentCreatorType, candidate.priceRobux, details],
  );
  const licenseFilter = useCallback(
    (license: LicenseResponse) =>
      isLicenseCompatibleWithCollectible(
        license,
        presentation?.isLimited ?? false,
        presentation?.isResellAllowed ?? false,
      ),
    [presentation?.isLimited, presentation?.isResellAllowed],
  );
  const analyticsContext = useMemo(
    () => ({
      source,
      itemType: presentation?.isBundle ? 'Bundle' : presentation ? 'Asset' : 'Unknown',
      isLimited: presentation?.isLimited ?? false,
      isResellAllowed: presentation?.isResellAllowed ?? false,
      hasDescription: Boolean(presentation?.description?.trim()),
      hasPrice: presentation?.price != null,
      priceState:
        presentation?.price == null ? 'unknown' : presentation.price === 0 ? 'free' : 'paid',
      hasSubtype: Boolean(details?.subtype),
      ...(entrySource === undefined ? {} : { entrySource }),
      ...(sourceView === undefined ? {} : { sourceView }),
    }),
    [details?.subtype, entrySource, presentation, source, sourceView],
  );
  const resellAllowedLabel = tPendingTranslation(
    'Resale allowed',
    'Label indicating whether owners may resell a limited avatar marketplace item.',
    translationKey('Label.ResellAllowed', TranslationNamespace.AgreementsManager),
  );
  const creatorEarningsLabel = getCreatorEarningsLabel(tPendingTranslation);
  const creatorEarningsBucketLabel =
    getCreatorEarningsBucketLabel(
      candidate.creatorEarningsBucket ?? candidate.creatorL90EarningsBucket ?? undefined,
      translation.translate,
      tPendingTranslation,
    ) ?? translation.translate('Label.Unknown');

  return (
    <MatchOfferPanelContent
      candidate={candidate}
      onSuccess={onSuccess}
      onBack={onBack}
      onClose={onClose}
      candidateType={AgreementCandidateType.Collectible}
      analyticsContext={analyticsContext}
      onPanelStateChange={onPanelStateChange}
      creationTile={
        details && presentation ? (
          <div className='flex flex-col gap-large'>
            <div
              className='margin-x-[calc(-1*var(--padding-small))] width-[calc(100%+2*var(--padding-small))]'
              data-testid='collectible-offer-creation-tile-wrapper'>
              <CollectibleItemTile
                thumbnailTargetId={presentation.thumbnailTargetId}
                itemType={presentation.isBundle ? 'bundle' : 'asset'}
                name={presentation.name ?? translation.translate('Label.Unknown')}
                creatorDisplayName={presentation.creatorDisplayName}
                creatorHasVerifiedBadge={presentation.creatorHasVerifiedBadge}
                price={presentation.price}
                limitedType={presentation.isLimited ? 'limited' : undefined}
                metadataTextSize='large'
                href={
                  presentation.targetId == null
                    ? undefined
                    : presentation.isBundle
                      ? getBundleUrl(presentation.targetId)
                      : getCatalogUrl(presentation.targetId)
                }
                interactionVariant='selectionOnHover'
              />
            </div>
            <KeyValuePairContainer itemSpacing='large'>
              {presentation.isLimited && (
                <KeyValuePair
                  label={resellAllowedLabel}
                  value={translateControls(
                    presentation.isResellAllowed ? 'Action.Yes' : 'Action.No',
                  )}
                />
              )}
              <KeyValuePair label={creatorEarningsLabel} value={creatorEarningsBucketLabel} />
            </KeyValuePairContainer>
          </div>
        ) : undefined
      }
      creationRequest={{
        isPending: itemDetailsRequest.isPending,
        isError: itemDetailsRequest.isError || (itemDetailsRequest.isSuccess && details == null),
      }}
      noLicensesDescription={tPendingTranslation(
        'In order to send license offers, you need to create at least one perpetual, marketplace license for this IP Family.',
        'Error shown when a rights holder has no perpetual Avatar Marketplace license available for a Collectible match offer.',
        translationKey(
          'Description.NoPerpetualAvatarMarketplaceLicensesForIpFamily',
          TranslationNamespace.AgreementsManager,
        ),
      )}
      licenseFilter={licenseFilter}
      noMatchingLicensesDescription={tPendingHtmlTranslation(
        'The available marketplace licenses for this IP family do not permit resale of IP-based items. You must {linkStart}create a license{linkEnd} that allows resale in order to send a license offer to this match.',
        'Error shown when Avatar Marketplace licenses exist for an IP Family but none have reselling terms matching the selected Collectible agreement candidate.',
        translationKey(
          'Error.NoAvatarMarketplaceLicenseWithMatchingResellingTerms',
          TranslationNamespace.AgreementsManager,
        ),
        [
          {
            opening: 'linkStart',
            closing: 'linkEnd',
            content: (chunks: ReactNode) => (
              <Link
                href={IP_LISTINGS_HREF}
                onClick={() =>
                  logEvent(LicenseManagerClickEvent.MatchOfferPanelCreateLicenseClickEvent, {
                    ...analyticsContext,
                    candidateType: AgreementCandidateType.Collectible,
                    agreementCandidateId: candidate.id ?? '',
                    ipFamilyId: candidate.ipFamilyId ?? '',
                    licenseType: LicenseType.MarketplaceSale,
                    reason: 'noCompatibleLicenses',
                  })
                }>
                {chunks}
              </Link>
            ),
          },
        ],
      )}
      configuration={COLLECTIBLE_MATCH_OFFER_CONFIGURATION}
    />
  );
};

export default CollectibleMatchOfferPanelContent;
