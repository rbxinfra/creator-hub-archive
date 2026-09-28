import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FunctionComponent,
  type ReactNode,
} from 'react';
import Link from 'next/link';
import {
  AgreementCandidateType,
  type AgreementCandidateResponse,
  type IndexedAgreementCandidateResponse,
} from '@rbx/client-content-licensing-api/v1';
import { useFlag } from '@rbx/flags';
import { Button, IconButton } from '@rbx/foundation-ui';
import { useTranslation, useTranslationWithNamespace } from '@rbx/intl';
import { Typography } from '@rbx/ui';
import { isIgnoreMatchEnabled as isIgnoreMatchEnabledFlag } from '@generated/flags/contentLicensing';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import type { GridListView } from '@modules/licenses/components/GridListViewToggle';
import { Flex } from '@modules/miscellaneous/components/Flex';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getBundleUrl, getCatalogUrl } from '@modules/miscellaneous/urls/www';
import { CollectibleItemTile } from '../../components/CollectibleItemTile';
import { KeyValuePair, KeyValuePairContainer } from '../../components/KeyValuePair';
import { IPH_AGREEMENT_CANDIDATE_DETAILS_HREF, IPH_AGREEMENT_DETAILS_HREF } from '../../urls';
import {
  LicenseManagerClickEvent,
  LicenseManagerImpressionEvent,
  useLicenseManagerLogger,
  useLicenseManagerLoggerLogOnce,
} from '../../utils/logger';
import useCollectibleMatchItemDetails from '../hooks/useCollectibleMatchItemDetails';
import { getCollectibleMatchPresentation } from './collectibleMatchPresentation';
import {
  getCreatorEarningsBucketLabel,
  getCreatorEarningsLabel,
} from './creatorEarningsBucketPresentation';
import getCollectibleItemTypeLabel from './getCollectibleItemTypeLabel';
import IgnoreMatchPanelContent from './IgnoreMatchPanelContent';
import { canViewAgreement } from './matchPanelAgreementStatus';
import MatchPanelLayout from './MatchPanelLayout';
import type {
  MatchDetailsPanelNavigation,
  MatchPanelAgreementStatus,
  MatchPanelState,
} from './matchPanelTypes';

type CollectibleMatchCandidate = AgreementCandidateResponse &
  Pick<
    IndexedAgreementCandidateResponse,
    'ipFamilyName' | 'candidateContentCreatorType' | 'creatorEarningsBucket' | 'priceRobux'
  >;

interface CollectibleMatchDetailsPanelContentProps {
  candidate: CollectibleMatchCandidate;
  onClose: () => void;
  onOfferLicense: () => void;
  /** Called after a match is successfully ignored so the parent can prune and advance. */
  onIgnored?: () => void;
  agreementStatusFromList?: MatchPanelAgreementStatus;
  navigation?: MatchDetailsPanelNavigation;
  rowPosition?: number;
  sourceView?: GridListView;
  onPanelStateChange?: (state: MatchPanelState) => void;
}

const CollectibleMatchDetailsPanelContent: FunctionComponent<
  CollectibleMatchDetailsPanelContentProps
> = ({
  candidate,
  onClose,
  onOfferLicense,
  onIgnored,
  agreementStatusFromList,
  navigation,
  rowPosition,
  sourceView,
  onPanelStateChange,
}) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { translate: translateCreations } = useTranslationWithNamespace(
    TranslationNamespace.Creations,
  );
  const { translate: translateControls } = useTranslationWithNamespace(
    TranslationNamespace.Controls,
  );
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { logEvent } = useLicenseManagerLogger();
  const { logOnce } = useLicenseManagerLoggerLogOnce();
  const panelStartedAtRef = useRef<number | null>(null);

  useEffect(() => {
    panelStartedAtRef.current = Date.now();
  }, [candidate.candidateId, candidate.id]);
  const [ignoreReasonViewState, setIgnoreReasonViewState] = useState({
    candidateId: candidate.id,
    isOpen: false,
  });
  if (ignoreReasonViewState.candidateId !== candidate.id) {
    setIgnoreReasonViewState({ candidateId: candidate.id, isOpen: false });
  }
  const { ready: isIgnoreMatchFlagReady, value: isIgnoreMatchEnabled } =
    useFlag(isIgnoreMatchEnabledFlag);
  const collectibleItemId = candidate.candidateId;
  const collectibleItemIds = useMemo(
    () => (collectibleItemId ? [collectibleItemId] : []),
    [collectibleItemId],
  );
  const itemDetailsQuery = useCollectibleMatchItemDetails(collectibleItemIds);
  const details = collectibleItemId ? itemDetailsQuery.data?.[collectibleItemId] : undefined;
  const agreementId = candidate.agreementId?.trim();
  const rowError = agreementStatusFromList?.rowError;
  const statusFromList = agreementStatusFromList?.status;
  const agreementStatusHasError = Boolean(rowError) || Boolean(agreementStatusFromList?.isError);
  const waitingOnAgreementStatus = !!agreementId && !!agreementStatusFromList?.isPending;
  const showViewAgreement = canViewAgreement({
    agreementId,
    rowError,
    status: statusFromList,
  });
  const isIgnoreMatchAllowed = isIgnoreMatchFlagReady && isIgnoreMatchEnabled;
  const showIgnoreButton = isIgnoreMatchAllowed && !waitingOnAgreementStatus && !showViewAgreement;
  const isIgnoreReasonViewOpen =
    ignoreReasonViewState.isOpen && ignoreReasonViewState.candidateId === candidate.id;

  const handleIgnoreClick = useCallback(() => {
    if (isIgnoreMatchAllowed) {
      logEvent(LicenseManagerClickEvent.IgnoreMatchPanelOpenClickEvent, {
        candidateType: AgreementCandidateType.Collectible,
        source: 'sidebar',
        ...(sourceView === undefined ? {} : { sourceView }),
      });
      setIgnoreReasonViewState({ candidateId: candidate.id, isOpen: true });
    }
  }, [candidate.id, isIgnoreMatchAllowed, logEvent, sourceView]);
  const handleIgnoreBack = useCallback(() => {
    setIgnoreReasonViewState({ candidateId: candidate.id, isOpen: false });
  }, [candidate.id]);
  const handleMatchIgnored = useCallback(() => {
    if (!isIgnoreMatchAllowed) {
      return;
    }
    setIgnoreReasonViewState({ candidateId: candidate.id, isOpen: false });
    onIgnored?.();
  }, [candidate.id, isIgnoreMatchAllowed, onIgnored]);
  const isLoading = itemDetailsQuery.isPending || !isIgnoreMatchFlagReady;
  const hasLoadFailure = !isLoading && (itemDetailsQuery.isError || !details);
  const panelState: MatchPanelState = isLoading ? 'loading' : hasLoadFailure ? 'error' : 'ready';
  const presentation = details
    ? getCollectibleMatchPresentation(
        details,
        candidate.candidateContentCreatorType ?? undefined,
        candidate.priceRobux,
      )
    : undefined;
  const itemType = presentation?.isBundle ? 'Bundle' : presentation ? 'Asset' : 'Unknown';
  const agreementState = agreementStatusHasError
    ? 'error'
    : waitingOnAgreementStatus
      ? 'pending'
      : showViewAgreement
        ? 'viewable'
        : 'notViewable';
  const analyticsContext = useMemo(
    () => ({
      candidateType: AgreementCandidateType.Collectible,
      itemType,
      agreementState,
      isLimited: presentation?.isLimited ?? false,
      isResellAllowed: presentation?.isResellAllowed ?? false,
      hasDescription: Boolean(presentation?.description?.trim()),
      hasPrice: presentation?.price != null,
      priceState:
        presentation?.price == null ? 'unknown' : presentation.price === 0 ? 'free' : 'paid',
      hasSubtype: Boolean(details?.subtype),
      source: 'sidebar',
      ...(sourceView === undefined ? {} : { sourceView }),
      ...(rowPosition === undefined ? {} : { rowPosition }),
    }),
    [agreementState, details?.subtype, itemType, presentation, rowPosition, sourceView],
  );
  const ignoreAnalyticsContext = useMemo(
    () => ({
      source: 'sidebar',
      ...(sourceView === undefined ? {} : { sourceView }),
    }),
    [sourceView],
  );
  const analyticsDedupeKey = candidate.id ?? candidate.candidateId ?? 'unknown';

  useEffect(() => {
    if (panelState !== 'ready') {
      return;
    }
    onPanelStateChange?.('ready');
    logOnce(
      LicenseManagerImpressionEvent.MatchDetailsPanelImpressionEvent,
      {
        ...analyticsContext,
        timeToReadyMs: Math.max(0, Date.now() - (panelStartedAtRef.current ?? Date.now())),
      },
      `${analyticsDedupeKey}:ready`,
    );
  }, [analyticsContext, analyticsDedupeKey, logOnce, onPanelStateChange, panelState]);

  useEffect(() => {
    if (panelState !== 'error') {
      return;
    }
    onPanelStateChange?.('error');
    logOnce(
      LicenseManagerImpressionEvent.MatchDetailsPanelLoadFailureImpressionEvent,
      {
        ...analyticsContext,
        failureReason: itemDetailsQuery.isError ? 'requestError' : 'missingItem',
        timeToFailureMs: Math.max(0, Date.now() - (panelStartedAtRef.current ?? Date.now())),
      },
      `${analyticsDedupeKey}:error`,
    );
  }, [
    analyticsContext,
    analyticsDedupeKey,
    itemDetailsQuery.isError,
    logOnce,
    onPanelStateChange,
    panelState,
  ]);

  useEffect(() => {
    if (!agreementStatusHasError) {
      return;
    }
    logOnce(
      LicenseManagerImpressionEvent.MatchDetailsPanelAgreementStatusErrorImpressionEvent,
      {
        ...analyticsContext,
        failureReason: rowError ? 'rowError' : 'batchFailure',
      },
      `${analyticsDedupeKey}:agreement-status-error`,
    );
  }, [agreementStatusHasError, analyticsContext, analyticsDedupeKey, logOnce, rowError]);

  const headerControls = (
    <>
      <IconButton
        type='button'
        variant='Utility'
        size='Medium'
        icon='icon-filled-chevron-large-left'
        ariaLabel={translate('Label.Previous')}
        isCircular
        onClick={navigation?.onPrevious}
        isDisabled={!navigation?.canGoPrevious}
      />
      <IconButton
        type='button'
        variant='Utility'
        size='Medium'
        icon='icon-filled-chevron-large-right'
        ariaLabel={translate('Label.Next')}
        isCircular
        onClick={navigation?.onNext}
        isDisabled={!navigation?.canGoNext}
      />
    </>
  );

  if (isLoading) {
    return (
      <MatchPanelLayout
        title={translate('Heading.ViewMatch')}
        onClose={onClose}
        headerControls={headerControls}
        loading
      />
    );
  }

  if (hasLoadFailure || !details || !presentation) {
    return (
      <MatchPanelLayout
        title={translate('Heading.ViewMatch')}
        onClose={onClose}
        headerControls={headerControls}>
        <Typography color='error'>{translate('Error.LoadingData')}</Typography>
      </MatchPanelLayout>
    );
  }

  if (isIgnoreReasonViewOpen) {
    return (
      <IgnoreMatchPanelContent
        candidateId={candidate.id}
        candidateType={AgreementCandidateType.Collectible}
        additionalAnalyticsContext={ignoreAnalyticsContext}
        onBack={handleIgnoreBack}
        onClose={onClose}
        onIgnored={handleMatchIgnored}
      />
    );
  }

  let primaryCta: ReactNode;
  if (waitingOnAgreementStatus) {
    primaryCta = (
      <Button
        variant='Emphasis'
        size='Large'
        className='fill [white-space:nowrap] text-align-x-center'
        isDisabled
        isLoading
      />
    );
  } else if (showViewAgreement) {
    primaryCta = (
      <Button
        asChild
        variant='Emphasis'
        size='Large'
        className='fill [white-space:nowrap] text-align-x-center'
        onClick={() => {
          logEvent(LicenseManagerClickEvent.MatchDetailsPanelViewAgreementClickEvent, {
            ...analyticsContext,
            agreementStatus: statusFromList ?? 'unknown',
          });
        }}>
        <Link href={IPH_AGREEMENT_DETAILS_HREF(agreementId ?? '')}>
          {translate('Action.ViewAgreement')}
        </Link>
      </Button>
    );
  } else {
    primaryCta = (
      <Button
        variant='Emphasis'
        size='Large'
        className='fill [white-space:nowrap] text-align-x-center'
        onClick={onOfferLicense}>
        {translate('Action.OfferLicense')}
      </Button>
    );
  }

  const footerButtons = (
    <>
      {primaryCta}
      {candidate.id && (
        <Button
          asChild
          variant='Standard'
          size='Large'
          className='fill [white-space:nowrap] text-align-x-center'
          onClick={() => {
            logEvent(LicenseManagerClickEvent.MatchDetailsPanelViewDetailsClickEvent, {
              ...analyticsContext,
              agreementCandidateId: candidate.id ?? '',
              destination: 'fullPage',
            });
          }}>
          <Link
            href={`${IPH_AGREEMENT_CANDIDATE_DETAILS_HREF(candidate.id)}?ref=sidebar${
              sourceView === undefined ? '' : `&sourceView=${sourceView}`
            }`}>
            {translate('Action.ViewDetails')}
          </Link>
        </Button>
      )}
      {showIgnoreButton && (
        <Button variant='Utility' size='Large' onClick={handleIgnoreClick}>
          {translate('Action.Ignore')}
        </Button>
      )}
    </>
  );

  const description = presentation.description?.trim()
    ? presentation.description
    : translate('Label.NoDescriptionAvailable');
  const limitedLabel = tPendingTranslation(
    'Limited',
    'Label indicating that an avatar marketplace item has a limited supply.',
    translationKey('Label.Limited', TranslationNamespace.AgreementsManager),
  );
  const resellAllowedLabel = tPendingTranslation(
    'Resell allowed',
    'Label indicating whether owners may resell a limited avatar marketplace item.',
    translationKey('Label.ResellAllowed', TranslationNamespace.AgreementsManager),
  );
  const creatorEarningsLabel = getCreatorEarningsLabel(tPendingTranslation);
  const creatorEarningsBucketLabel =
    getCreatorEarningsBucketLabel(
      candidate.creatorEarningsBucket,
      translate,
      tPendingTranslation,
    ) ?? translate('Label.Unknown');
  return (
    <MatchPanelLayout
      title={translate('Heading.ViewMatch')}
      onClose={onClose}
      headerControls={headerControls}
      buttons={footerButtons}>
      <Flex flexDirection='column'>
        <Typography variant='h6'>{translate('Label.Creation')}</Typography>
        <div
          className='margin-x-[calc(-1*var(--padding-small))] width-[calc(100%+2*var(--padding-small))]'
          data-testid='collectible-details-creation-tile-wrapper'>
          <CollectibleItemTile
            thumbnailTargetId={presentation.thumbnailTargetId}
            itemType={presentation.isBundle ? 'bundle' : 'asset'}
            name={presentation.name ?? translate('Label.Unknown')}
            creatorDisplayName={presentation.creatorDisplayName}
            price={presentation.price}
            href={
              presentation.targetId == null
                ? undefined
                : presentation.isBundle
                  ? getBundleUrl(presentation.targetId)
                  : getCatalogUrl(presentation.targetId)
            }
            interactionVariant='selectionOnHover'
            onClick={
              presentation.targetId == null
                ? undefined
                : () =>
                    logEvent(LicenseManagerClickEvent.MatchDetailsPanelViewCreationClickEvent, {
                      ...analyticsContext,
                      destination: presentation.isBundle ? 'bundleDetails' : 'catalogDetails',
                    })
            }
          />
        </div>
        <KeyValuePairContainer>
          <KeyValuePair
            label={translate('Label.Description')}
            value={<Typography whiteSpace='pre-wrap'>{description}</Typography>}
          />
          <KeyValuePair
            label={translate('Label.Type')}
            value={getCollectibleItemTypeLabel(details, translateCreations, tPendingTranslation)}
          />
          <KeyValuePair
            label={limitedLabel}
            value={translateControls(presentation.isLimited ? 'Action.Yes' : 'Action.No')}
          />
          {presentation.isLimited && (
            <KeyValuePair
              label={resellAllowedLabel}
              value={translateControls(presentation.isResellAllowed ? 'Action.Yes' : 'Action.No')}
            />
          )}
          <KeyValuePair label={creatorEarningsLabel} value={creatorEarningsBucketLabel} />
          <KeyValuePair
            label={translate('Label.DetectedIpFamily')}
            value={candidate.ipFamilyName}
          />
        </KeyValuePairContainer>
      </Flex>
    </MatchPanelLayout>
  );
};

export default CollectibleMatchDetailsPanelContent;
