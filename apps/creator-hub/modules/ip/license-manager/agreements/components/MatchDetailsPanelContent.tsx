import type { FunctionComponent } from 'react';
import React, {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import Link from 'next/link';
import {
  AgreementCandidateType,
  type AgreementCandidateResponse,
} from '@rbx/client-content-licensing-api/v1';
import { useFlag } from '@rbx/flags';
import {
  Button,
  Icon,
  IconButton,
  Link as FoundationLink,
  Tooltip,
  TooltipTrigger,
  VisuallyHidden,
} from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import { Typography, Alert } from '@rbx/ui';
import {
  isExperiencePreviewEnabled as isExperiencePreviewEnabledFlag,
  isIgnoreMatchEnabled as isIgnoreMatchEnabledFlag,
} from '@generated/flags/contentLicensing';
import { Flex } from '@modules/miscellaneous/components/Flex';
import DisabledActionTooltip, {
  type DisabledActionTooltipLink,
} from '../../../components/DisabledActionTooltip';
import { useNeutralIpSnackbar } from '../../../hooks/useIpSnackbar';
import { useIpFamilyQuery } from '../../../ipFamilies/hooks/ipFamily';
import { ContentTile, ContentType } from '../../components/ContentTile';
import CreatorName from '../../components/CreatorName';
import { KeyValuePair, KeyValuePairContainer } from '../../components/KeyValuePair';
import {
  EXTERNAL_EXPERIENCE_HREF,
  IPH_AGREEMENT_DETAILS_HREF,
  IPH_MATCH_DETAILS_TAB_HREF,
} from '../../urls';
import {
  getCreationDauRangeLabelFromEnum,
  getLifetimeVisitsRangeLabelFromEnum,
} from '../../utils/dauEnum';
import {
  LicenseManagerClickEvent,
  LicenseManagerImpressionEvent,
  useLicenseManagerLogger,
  useLicenseManagerLoggerLogOnce,
} from '../../utils/logger';
import MatchDetailsTabs from '../enums/MatchDetailsTabs';
import useDebouncedContentMaturity, {
  NO_CONTENT_MATURITY_FOUND_FOR_ID,
} from '../hooks/experienceGuidelines';
import { NO_GAME_FOUND_FOR_ID, useDebouncedGameDetails } from '../hooks/games';
import { useAssetImageUrlsQuery } from '../hooks/useAssetImageUrlsQuery';
import { useGetPlacefileImagesQuery } from '../hooks/useGetPlacefileImagesQuery';
import useMatchNavigationFocus from '../hooks/useMatchNavigationFocus';
import {
  getExperiencePreviewAnalyticsContext,
  logExperiencePreviewEvent,
  serializeExperiencePreviewAnalyticsContext,
} from '../utils/experiencePreviewAnalytics';
import formatDate from '../utils/formatDate';
import { canViewAgreement } from '../utils/matchPanelAgreementStatus';
import DetectedScreenshotsGrid, { MAX_SCREENSHOTS } from './DetectedScreenshotsGrid';
import IgnoreMatchPanelContent from './IgnoreMatchPanelContent';
import type { InspectorImage } from './ImageInspector';
import ImageInspector from './ImageInspector';
import {
  AgreementStatusFromBatchMaps,
  type AgreementStatusesColumnProps,
} from './IphMatchStatusLabel';
import MatchPanelLayout from './MatchPanelLayout';
import type {
  MatchDetailsPanelNavigation,
  MatchPanelAgreementStatus,
  MatchPanelState,
} from './matchPanelTypes';
import type {
  GetUniverseMatchDetailsAction,
  UniverseMatchesBulkSelectionRow,
} from './UniverseMatchesTable.types';

export type { MatchDetailsPanelNavigation, MatchPanelAgreementStatus } from './matchPanelTypes';

interface MatchDetailsPanelContentProps {
  candidate: AgreementCandidateResponse;
  onClose: () => void;
  onOfferLicense: (row: UniverseMatchesBulkSelectionRow) => void;
  offerLicenseDisabledReason?: string;
  offerLicenseDisabledReasonLink?: DisabledActionTooltipLink;
  allowIgnoreMatch?: boolean;
  /** From {@link Matches} agreement status batch query when the candidate has an agreement id. */
  agreementStatusFromList?: MatchPanelAgreementStatus;
  navigation?: MatchDetailsPanelNavigation;
  /** Called after a match is successfully ignored (post-200) so the parent can prune + advance. */
  onIgnored?: () => void;
  rowPosition?: number;
  onPanelStateChange?: (state: MatchPanelState) => void;
  getEnforcementAction?: GetUniverseMatchDetailsAction;
}

/**
 * Show details about a match to IPH along with button to progress to the send offer step
 */
const MatchDetailsPanelContent: FunctionComponent<MatchDetailsPanelContentProps> = ({
  candidate,
  onClose,
  onOfferLicense,
  offerLicenseDisabledReason,
  offerLicenseDisabledReasonLink,
  allowIgnoreMatch = true,
  agreementStatusFromList,
  navigation,
  onIgnored,
  rowPosition,
  onPanelStateChange,
  getEnforcementAction,
}) => {
  const enforcementDisabledReasonId = useId();
  const { translate } = useTranslation();
  const { locale } = useLocalization();
  const resolvedLocale = locale ?? Locale.English;
  const enqueueNeutralSnackbar = useNeutralIpSnackbar();
  const { logEvent } = useLicenseManagerLogger();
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
  const { logOnce } = useLicenseManagerLoggerLogOnce();

  const analyticsContext = useMemo(
    () => getExperiencePreviewAnalyticsContext(candidate),
    [candidate],
  );
  const analyticsContextDedupeKey = serializeExperiencePreviewAnalyticsContext(analyticsContext);

  const [inspectorOpenIndex, setInspectorOpenIndex] = useState<number | null>(null);
  const handleScreenshotClick = useCallback(
    (index: number) => {
      logExperiencePreviewEvent(
        logEvent,
        LicenseManagerClickEvent.ExperiencePreviewImageClickEvent,
        { ...analyticsContext, source: 'sidebar' },
      );
      logExperiencePreviewEvent(
        logEvent,
        LicenseManagerClickEvent.ExperiencePreviewInspectButtonClickEvent,
        { ...analyticsContext, source: 'sidebar' },
      );
      setInspectorOpenIndex(index);
    },
    [logEvent, analyticsContext],
  );
  const handleInspectorClose = useCallback(() => {
    setInspectorOpenIndex(null);
  }, []);

  const handleViewDetailsClick = useCallback(() => {
    logExperiencePreviewEvent(
      logEvent,
      LicenseManagerClickEvent.ExperiencePreviewSidebarExpandClickEvent,
      { ...analyticsContext, destination: MatchDetailsTabs.Details },
    );
  }, [logEvent, analyticsContext]);

  const { ready: isIgnoreMatchFlagReady, value: isIgnoreMatchEnabled } =
    useFlag(isIgnoreMatchEnabledFlag);
  const isIgnoreMatchAllowed = allowIgnoreMatch && isIgnoreMatchFlagReady && isIgnoreMatchEnabled;
  const isIgnoreReasonViewOpen =
    ignoreReasonViewState.isOpen && ignoreReasonViewState.candidateId === candidate.id;

  const handleIgnoreClick = useCallback(() => {
    if (!isIgnoreMatchAllowed) {
      return;
    }
    logEvent(LicenseManagerClickEvent.IgnoreMatchPanelOpenClickEvent, {
      candidateType: AgreementCandidateType.Universe,
    });
    setIgnoreReasonViewState({ candidateId: candidate.id, isOpen: true });
  }, [candidate.id, isIgnoreMatchAllowed, logEvent]);

  const handleIgnoreBack = useCallback(() => {
    setIgnoreReasonViewState({ candidateId: candidate.id, isOpen: false });
  }, [candidate.id]);

  const candidateId = candidate.id;

  const handlePanelIgnored = useCallback(() => {
    if (!isIgnoreMatchAllowed) {
      return;
    }
    setIgnoreReasonViewState({ candidateId: candidate.id, isOpen: false });
    onIgnored?.();
  }, [candidate.id, isIgnoreMatchAllowed, onIgnored]);

  const handleViewGalleryClick = useCallback(() => {
    logExperiencePreviewEvent(
      logEvent,
      LicenseManagerClickEvent.ExperiencePreviewSidebarExpandClickEvent,
      { ...analyticsContext, destination: MatchDetailsTabs.Gallery },
    );
  }, [logEvent, analyticsContext]);

  const notifyLinkCopied = useCallback(() => {
    logExperiencePreviewEvent(
      logEvent,
      LicenseManagerClickEvent.ExperiencePreviewCopyImageLinkClickEvent,
      { ...analyticsContext, source: 'sidebar' },
    );
    enqueueNeutralSnackbar(translate('Label.LinkCopied'));
  }, [analyticsContext, enqueueNeutralSnackbar, logEvent, translate]);

  const matchScreenshotsGalleryHrefForShare =
    candidate.id != null
      ? IPH_MATCH_DETAILS_TAB_HREF(candidate.id, MatchDetailsTabs.Gallery)
      : undefined;
  const getShareUrl = useCallback(
    (image: InspectorImage) =>
      matchScreenshotsGalleryHrefForShare
        ? `${window.location.origin}${matchScreenshotsGalleryHrefForShare}&inspect=${image.assetId}`
        : '',
    [matchScreenshotsGalleryHrefForShare],
  );

  const experienceId = Number(candidate.candidateId);
  const { ready: isExperiencePreviewFlagReady, value: isExperiencePreviewEnabled } = useFlag(
    isExperiencePreviewEnabledFlag,
    { universeId: experienceId },
  );
  const showPlacefileScreenshots = isExperiencePreviewFlagReady && isExperiencePreviewEnabled;

  const gameRequest = useDebouncedGameDetails(experienceId);
  const maturityRequest = useDebouncedContentMaturity(experienceId);
  const ipFamilyRequest = useIpFamilyQuery(candidate.ipFamilyId ?? undefined);
  const placefileImagesQuery = useGetPlacefileImagesQuery({
    agreementCandidateId: candidate.id ?? undefined,
    enabled: showPlacefileScreenshots,
  });
  const placefileAssetIds = placefileImagesQuery.data ?? [];
  const imageUrlsQuery = useAssetImageUrlsQuery(placefileAssetIds);
  const resolvedScreenshotUrls = placefileAssetIds
    .map((assetId) => imageUrlsQuery.data?.get(assetId))
    .filter((imageUrl): imageUrl is string => Boolean(imageUrl));
  const screenshotItems = placefileAssetIds
    .map((assetId) => {
      const imageUrl = imageUrlsQuery.data?.get(assetId);
      return imageUrl ? { assetId, imageUrl } : null;
    })
    .filter((entry): entry is { assetId: number; imageUrl: string } => entry !== null);
  const isScreenshotsLoading = placefileAssetIds.length > 0 && imageUrlsQuery.isLoading;
  const skeletonCount = Math.min(placefileAssetIds.length, MAX_SCREENSHOTS);

  const agreementId = candidate.agreementId ?? undefined;

  const isPending = gameRequest.isPending || maturityRequest.isPending || ipFamilyRequest.isPending;

  const hasError =
    (gameRequest.error ?? maturityRequest.error ?? ipFamilyRequest.error) != null ||
    gameRequest.data === NO_GAME_FOUND_FOR_ID;

  const isPanelLoading = isPending || !isExperiencePreviewFlagReady || !isIgnoreMatchFlagReady;
  const hasLoadFailure =
    !isPanelLoading &&
    (hasError || gameRequest.data == null || gameRequest.data === NO_GAME_FOUND_FOR_ID);
  const panelState: MatchPanelState = isPanelLoading
    ? 'loading'
    : hasLoadFailure
      ? 'error'
      : 'ready';
  const isPanelContentReady =
    panelState === 'ready' && gameRequest.data != null && gameRequest.data !== NO_GAME_FOUND_FOR_ID;
  const rowError = agreementStatusFromList?.rowError;
  const statusFromList = agreementStatusFromList?.status;
  const agreementStatusHasError = Boolean(rowError) || Boolean(agreementStatusFromList?.isError);
  const waitingOnAgreementStatus = !!agreementId && !!agreementStatusFromList?.isPending;
  const showViewAgreement = canViewAgreement({
    agreementId,
    rowError,
    status: statusFromList,
  });
  const agreementState = agreementStatusHasError
    ? 'error'
    : waitingOnAgreementStatus
      ? 'pending'
      : showViewAgreement
        ? 'viewable'
        : 'notViewable';
  const hasDescription =
    gameRequest.data !== NO_GAME_FOUND_FOR_ID && Boolean(gameRequest.data?.description?.trim());
  const matchPanelAnalyticsContext = useMemo(
    () => ({
      candidateType: AgreementCandidateType.Universe,
      itemType: 'Universe',
      agreementState,
      hasDescription,
      ...(rowPosition === undefined ? {} : { rowPosition }),
    }),
    [agreementState, hasDescription, rowPosition],
  );

  useEffect(() => {
    if (!isPanelContentReady) {
      return;
    }
    onPanelStateChange?.('ready');
    if (showPlacefileScreenshots) {
      logExperiencePreviewEvent(
        logOnce,
        LicenseManagerImpressionEvent.ExperiencePreviewMatchDetailsPanelImpressionEvent,
        analyticsContext,
        analyticsContextDedupeKey,
      );
    }
    logOnce(
      LicenseManagerImpressionEvent.MatchDetailsPanelImpressionEvent,
      {
        ...matchPanelAnalyticsContext,
        timeToReadyMs: Math.max(0, Date.now() - (panelStartedAtRef.current ?? Date.now())),
      },
      `${analyticsContextDedupeKey}:match-panel`,
    );
  }, [
    isPanelContentReady,
    logOnce,
    analyticsContext,
    analyticsContextDedupeKey,
    matchPanelAnalyticsContext,
    onPanelStateChange,
    showPlacefileScreenshots,
  ]);

  useEffect(() => {
    if (panelState !== 'error') {
      return;
    }
    onPanelStateChange?.('error');
    const failureReason =
      gameRequest.error != null
        ? 'experienceRequestError'
        : maturityRequest.error != null
          ? 'maturityRequestError'
          : ipFamilyRequest.error != null
            ? 'ipFamilyRequestError'
            : 'missingExperience';
    logOnce(
      LicenseManagerImpressionEvent.MatchDetailsPanelLoadFailureImpressionEvent,
      {
        ...matchPanelAnalyticsContext,
        failureReason,
        timeToFailureMs: Math.max(0, Date.now() - (panelStartedAtRef.current ?? Date.now())),
      },
      `${analyticsContextDedupeKey}:match-panel-error`,
    );
  }, [
    analyticsContextDedupeKey,
    gameRequest.error,
    ipFamilyRequest.error,
    logOnce,
    matchPanelAnalyticsContext,
    maturityRequest.error,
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
        ...matchPanelAnalyticsContext,
        failureReason: rowError ? 'rowError' : 'batchFailure',
      },
      `${analyticsContextDedupeKey}:agreement-status-error`,
    );
  }, [
    analyticsContextDedupeKey,
    agreementStatusHasError,
    logOnce,
    matchPanelAnalyticsContext,
    rowError,
  ]);

  const isScreenshotDataSettled =
    isExperiencePreviewFlagReady &&
    (!showPlacefileScreenshots || (placefileImagesQuery.isFetched && !isScreenshotsLoading));

  useEffect(() => {
    if (!isPanelContentReady || !isScreenshotDataSettled || !showPlacefileScreenshots) {
      return;
    }
    logExperiencePreviewEvent(
      logOnce,
      LicenseManagerImpressionEvent.ExperiencePreviewScreenshotsAvailableImpressionEvent,
      {
        ...analyticsContext,
        totalImages: placefileAssetIds.length,
        availableImages: screenshotItems.length,
      },
      `${analyticsContextDedupeKey}:screenshots`,
    );
  }, [
    isPanelContentReady,
    isScreenshotDataSettled,
    showPlacefileScreenshots,
    logOnce,
    analyticsContext,
    analyticsContextDedupeKey,
    placefileAssetIds.length,
    screenshotItems.length,
  ]);

  const title = translate('Heading.ViewMatch');

  const { previousButtonRef, nextButtonRef, onPrevious, onNext } =
    useMatchNavigationFocus(navigation);
  const headerControls = (
    <>
      <IconButton
        type='button'
        variant='Utility'
        size='Medium'
        icon='icon-filled-chevron-large-left'
        ariaLabel={translate('Label.Previous')}
        isCircular
        ref={previousButtonRef}
        onClick={onPrevious}
        isDisabled={!navigation?.canGoPrevious}
      />
      <IconButton
        type='button'
        variant='Utility'
        size='Medium'
        icon='icon-filled-chevron-large-right'
        ariaLabel={translate('Label.Next')}
        isCircular
        ref={nextButtonRef}
        onClick={onNext}
        isDisabled={!navigation?.canGoNext}
      />
    </>
  );

  if (isPanelLoading) {
    return (
      <MatchPanelLayout title={title} onClose={onClose} headerControls={headerControls} loading />
    );
  }

  const game = gameRequest.data;

  if (hasError) {
    return (
      <MatchPanelLayout title={title} onClose={onClose} headerControls={headerControls}>
        <Typography color='error'>{translate('Error.LoadingData')}</Typography>
      </MatchPanelLayout>
    );
  }

  const contentMaturity =
    maturityRequest.error != null || maturityRequest.data === NO_CONTENT_MATURITY_FOUND_FOR_ID
      ? translate('Label.MaturityRatingNoneAvailable')
      : maturityRequest.data;
  const ipFamily = ipFamilyRequest.data;

  if (!game || game === NO_GAME_FOUND_FOR_ID) {
    return (
      <MatchPanelLayout title={title} onClose={onClose} headerControls={headerControls}>
        <Typography color='error'>
          {translate('Error.ExperienceNotAvailable', {
            id: `${experienceId}`,
          })}
        </Typography>
      </MatchPanelLayout>
    );
  }

  const gameDescription = game.description?.trim()
    ? game.description
    : translate('Label.NoDescriptionAvailable');

  const agreementCandidateId = candidate.id;
  const matchDetailsPageHref =
    agreementCandidateId != null
      ? `${IPH_MATCH_DETAILS_TAB_HREF(agreementCandidateId, MatchDetailsTabs.Details)}&ref=sidebar`
      : undefined;
  const matchScreenshotsGalleryHref =
    agreementCandidateId != null
      ? `${IPH_MATCH_DETAILS_TAB_HREF(agreementCandidateId, MatchDetailsTabs.Gallery)}&ref=sidebar`
      : undefined;

  const viewDetailsButtonLabel = translate('Action.ViewDetails');
  const viewGalleryLinkLabel = translate('Action.ViewGallery');
  const ignoreButtonLabel = translate('Action.Ignore');

  const imagesAsOfDate = candidate.discoveredAt
    ? formatDate(candidate.discoveredAt, resolvedLocale)
    : translate('Label.Unknown');

  const resolvedScreenshotCount = resolvedScreenshotUrls.length;
  const showScreenshotsSection =
    showPlacefileScreenshots &&
    placefileImagesQuery.isFetched &&
    (isScreenshotsLoading || resolvedScreenshotCount > 0);
  let screenshotsTitle: string;
  if (isScreenshotsLoading) {
    screenshotsTitle = translate('Label.DetectedScreenshots');
  } else if (resolvedScreenshotCount === 1) {
    screenshotsTitle = translate('Label.DetectedScreenshotsWithImageCountSingular');
  } else {
    screenshotsTitle = translate('Label.DetectedScreenshotsWithImageCount', {
      count: String(resolvedScreenshotCount),
    });
  }

  const isOfferLicenseCta = !waitingOnAgreementStatus && !showViewAgreement;
  const showIgnoreButton = isIgnoreMatchAllowed && isOfferLicenseCta;
  const ctaClassName = 'shrink-0 width-fit max-width-full [white-space:normal] text-align-x-center';
  const matchRow = {
    candidate,
    displayName: game.name ?? translate('Label.Unknown'),
    creatorDisplayName: game.creator?.name,
    rootPlaceId: game.rootPlaceId ?? undefined,
  };

  let primaryCta: ReactNode;
  if (waitingOnAgreementStatus) {
    primaryCta = (
      <Button variant='Emphasis' size='Medium' className={ctaClassName} isDisabled isLoading />
    );
  } else if (showViewAgreement) {
    primaryCta = (
      <Button
        asChild
        variant='Emphasis'
        size='Medium'
        className={ctaClassName}
        onClick={() =>
          logEvent(LicenseManagerClickEvent.MatchDetailsPanelViewAgreementClickEvent, {
            ...matchPanelAnalyticsContext,
            agreementStatus: statusFromList ?? 'unknown',
          })
        }>
        <Link href={IPH_AGREEMENT_DETAILS_HREF(agreementId ?? '')}>
          {translate('Action.ViewAgreement')}
        </Link>
      </Button>
    );
  } else {
    const offerLicenseButton = (
      <Button
        variant='Emphasis'
        size='Medium'
        className={ctaClassName}
        onClick={() => onOfferLicense(matchRow)}>
        {translate('Action.OfferLicense')}
      </Button>
    );
    primaryCta = offerLicenseDisabledReason ? (
      <DisabledActionTooltip
        reason={offerLicenseDisabledReason}
        link={offerLicenseDisabledReasonLink}
        position='top-center'
        wrapperClassName={ctaClassName}>
        {(ariaProps) => (
          <Button
            variant='Emphasis'
            size='Medium'
            className={ctaClassName}
            isDisabled
            aria-describedby={ariaProps['aria-describedby']}>
            {translate('Action.OfferLicense')}
          </Button>
        )}
      </DisabledActionTooltip>
    ) : (
      offerLicenseButton
    );
  }

  const ignoreButton = showIgnoreButton ? (
    <Button variant='Utility' size='Medium' className={ctaClassName} onClick={handleIgnoreClick}>
      {ignoreButtonLabel}
    </Button>
  ) : null;
  const enforcementAction = getEnforcementAction?.(matchRow);
  const enforcementButton = enforcementAction ? (
    enforcementAction.disabledReason ? (
      <>
        <Tooltip title={enforcementAction.disabledReason} position='top-center'>
          <TooltipTrigger asChild>
            <span className={ctaClassName}>
              <Button
                variant='Standard'
                size='Medium'
                className={ctaClassName}
                isDisabled
                aria-describedby={enforcementDisabledReasonId}>
                {enforcementAction.label}
              </Button>
            </span>
          </TooltipTrigger>
        </Tooltip>
        <VisuallyHidden id={enforcementDisabledReasonId}>
          {enforcementAction.disabledReason}
        </VisuallyHidden>
      </>
    ) : (
      <Button
        variant='Standard'
        size='Medium'
        className={ctaClassName}
        onClick={enforcementAction.onClick}>
        {enforcementAction.label}
      </Button>
    )
  ) : null;

  const footerButtons =
    showPlacefileScreenshots && matchDetailsPageHref != null ? (
      <>
        <span className='[display:contents]'>{primaryCta}</span>
        <Button
          asChild
          variant='Standard'
          size='Medium'
          className={ctaClassName}
          onClick={handleViewDetailsClick}>
          <Link href={matchDetailsPageHref}>{viewDetailsButtonLabel}</Link>
        </Button>
        {enforcementButton}
        {ignoreButton}
      </>
    ) : (
      <>
        <span className='[display:contents]'>{primaryCta}</span>
        {enforcementButton}
        {ignoreButton}
      </>
    );

  const inspectorImages: InspectorImage[] = screenshotItems.map((item) => ({
    key: `screenshot-${item.assetId}`,
    src: item.imageUrl,
    assetId: item.assetId,
  }));
  const creationTile = (
    <ContentTile
      header={game.name ?? ''}
      subheader={
        game.creator?.name ? (
          <CreatorName
            creatorName={game.creator.name}
            creatorType={game.creator.type}
            hasVerifiedBadge={game.creator.hasVerifiedBadge === true}
          />
        ) : (
          ''
        )
      }
      thumbnailTargetId={game.id ?? experienceId}
      type={ContentType.Universe}
      link={game.rootPlaceId != null ? EXTERNAL_EXPERIENCE_HREF(game.rootPlaceId) : undefined}
      onLinkClick={() =>
        logEvent(LicenseManagerClickEvent.MatchDetailsPanelViewCreationClickEvent, {
          ...matchPanelAnalyticsContext,
          destination: 'experienceDetails',
        })
      }
    />
  );

  if (isIgnoreReasonViewOpen) {
    return (
      <IgnoreMatchPanelContent
        candidateId={candidateId}
        candidateType={AgreementCandidateType.Universe}
        creationTile={creationTile}
        onBack={handleIgnoreBack}
        onClose={onClose}
        onIgnored={handlePanelIgnored}
      />
    );
  }

  return (
    <>
      <MatchPanelLayout
        title={title}
        onClose={onClose}
        headerControls={headerControls}
        buttons={footerButtons}>
        {rowError && <Alert severity='error'>{translate('Label.ErrorFetchingStatus')}</Alert>}
        <div className='flex flex-col gap-large'>
          <Typography variant='h6'>{translate('Label.Creation')}</Typography>
          <div>{creationTile}</div>

          <KeyValuePairContainer itemSpacing='large'>
            <KeyValuePair
              label={translate('Label.Description')}
              value={<Typography whiteSpace='pre-wrap'>{gameDescription}</Typography>}
            />
            <KeyValuePair label={translate('Label.ContentMaturity')} value={contentMaturity} />
            <KeyValuePair
              label={translate('Label.DauRange')}
              value={translate(getCreationDauRangeLabelFromEnum(candidate.dau7DayBucket))}
            />
            <KeyValuePair
              label={translate('Label.LifetimeVisitsRange')}
              value={translate(
                getLifetimeVisitsRangeLabelFromEnum(
                  candidate.creatorLifetimeVisitBucket ?? undefined,
                ),
              )}
            />
            <KeyValuePair label={translate('Label.DetectedIpFamily')} value={ipFamily?.name} />
            <KeyValuePair
              label={translate('Label.Status')}
              value={
                <AgreementStatusFromBatchMaps
                  agreementId={agreementId ?? null}
                  column={
                    {
                      statusByAgreementId:
                        agreementId && statusFromList !== undefined
                          ? { [agreementId]: statusFromList }
                          : {},
                      errorsByAgreementId:
                        agreementId && rowError ? { [agreementId]: rowError } : undefined,
                      isPending: agreementStatusFromList?.isPending ?? false,
                      isError: agreementStatusFromList?.isError ?? false,
                    } satisfies AgreementStatusesColumnProps
                  }
                />
              }
            />
          </KeyValuePairContainer>

          {showScreenshotsSection && (
            <div className='margin-top-medium'>
              <Flex flexDirection='column' gap={8}>
                <Flex alignItems='center' gap={8}>
                  <Typography variant='h6'>{screenshotsTitle}</Typography>
                  {!isScreenshotsLoading && matchScreenshotsGalleryHref != null && (
                    <FoundationLink asChild size='Small' underline='none' className='content-link'>
                      <Link href={matchScreenshotsGalleryHref} onClick={handleViewGalleryClick}>
                        <span className='inline-flex items-center gap-xsmall'>
                          <span className='[display:contents]'>{viewGalleryLinkLabel}</span>
                          <Icon name='icon-regular-chevron-small-right' size='XSmall' />
                        </span>
                      </Link>
                    </FoundationLink>
                  )}
                </Flex>
                <Typography
                  variant='body1'
                  className='margin-none'
                  data-testid='detected-screenshots-disclaimer'>
                  {translate('Label.DetectedScreenshotsDisclaimer', { date: imagesAsOfDate })}
                </Typography>
                <DetectedScreenshotsGrid
                  items={screenshotItems.map((item) => ({
                    imageUrl: item.imageUrl,
                    assetId: item.assetId,
                  }))}
                  isLoading={isScreenshotsLoading}
                  skeletonCount={skeletonCount}
                  onItemClick={handleScreenshotClick}
                />
              </Flex>
            </div>
          )}
        </div>
      </MatchPanelLayout>
      {inspectorOpenIndex !== null && inspectorImages.length > 0 && (
        <ImageInspector
          images={inspectorImages}
          title={game.name ?? ''}
          experienceHref={
            game.rootPlaceId != null ? EXTERNAL_EXPERIENCE_HREF(game.rootPlaceId) : undefined
          }
          getShareUrl={getShareUrl}
          onLinkCopied={notifyLinkCopied}
          initialIndex={inspectorOpenIndex}
          onClose={handleInspectorClose}
        />
      )}
    </>
  );
};

export default MatchDetailsPanelContent;
