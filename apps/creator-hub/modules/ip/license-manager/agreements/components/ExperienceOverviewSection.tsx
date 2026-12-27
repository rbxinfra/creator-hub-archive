import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ExperienceOverviewStatus,
  type AgreementCandidateResponse,
} from '@rbx/client-content-licensing-api/v1';
import { Button } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Skeleton, Typography } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useNeutralIpSnackbar } from '../../../hooks/useIpSnackbar';
import {
  LicenseManagerClickEvent,
  LicenseManagerImpressionEvent,
  useLicenseManagerLogger,
  useLicenseManagerLoggerLogOnce,
} from '../../utils/logger';
import { useExperienceOverviewRevealed } from '../hooks/useExperienceOverviewRevealed';
import { useGetExperienceOverviewQuery } from '../hooks/useGetExperienceOverviewQuery';
import {
  getExperiencePreviewAnalyticsContext,
  logExperiencePreviewEvent,
} from '../utils/experiencePreviewAnalytics';

const OVERVIEW_BOX_CLASS =
  'flex flex-col gap-medium stroke-standard stroke-default radius-medium padding-large';
const OVERVIEW_TEXT_CLASS = 'text-body-medium margin-none';

// Generating is shown for a fixed time after Generate is clicked so the overview appears to be
// generated on request, even though it was prefetched.
export const GENERATING_DURATION_MS = 250;

type OverviewPhase = 'checking' | 'idle' | 'loading' | 'error' | 'ready' | 'unavailable';

interface ExperienceOverviewSectionProps {
  candidate: AgreementCandidateResponse;
}

/**
 * "Experience overview" block on the match Details tab. The overview is prefetched so experiences
 * without one show the empty state straight away; otherwise the overview is revealed only after the
 * IP holder clicks Generate, and stays revealed for that candidate for the rest of the session.
 */
const ExperienceOverviewSection: FunctionComponent<ExperienceOverviewSectionProps> = ({
  candidate,
}) => {
  const { translate } = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { logEvent } = useLicenseManagerLogger();
  const { logOnce } = useLicenseManagerLoggerLogOnce();
  const enqueueNeutralSnackbar = useNeutralIpSnackbar();

  const agreementCandidateId = candidate.id ?? undefined;
  const [generateState, setGenerateState] = useState<{
    candidateId?: string;
    isDurationElapsed: boolean;
  } | null>(null);
  const isGenerateClicked =
    agreementCandidateId != null && generateState?.candidateId === agreementCandidateId;
  const isGeneratingDurationElapsed = isGenerateClicked && generateState.isDurationElapsed;

  useEffect(() => {
    if (!isGenerateClicked || isGeneratingDurationElapsed) {
      return undefined;
    }
    const timer = setTimeout(() => {
      setGenerateState((state) => state && { ...state, isDurationElapsed: true });
    }, GENERATING_DURATION_MS);
    return () => clearTimeout(timer);
  }, [isGenerateClicked, isGeneratingDurationElapsed]);

  const overviewQuery = useGetExperienceOverviewQuery({ agreementCandidateId, enabled: true });
  const overview = overviewQuery.data;
  const { isRevealed, markRevealed } = useExperienceOverviewRevealed(agreementCandidateId);

  let phase: OverviewPhase;
  if (overview?.status === ExperienceOverviewStatus.Unavailable) {
    phase = 'unavailable';
  } else if (isGenerateClicked) {
    if (!isGeneratingDurationElapsed || overviewQuery.isFetching) {
      phase = 'loading';
    } else {
      phase = overview ? 'ready' : 'error';
    }
  } else if (isRevealed && overview) {
    phase = 'ready';
  } else {
    phase = overviewQuery.isPending && overviewQuery.isFetching ? 'checking' : 'idle';
  }

  const analyticsContext = useMemo(
    () => ({
      ...getExperiencePreviewAnalyticsContext(candidate),
      universeId: candidate.candidateId ?? '',
    }),
    [candidate],
  );
  const version = overview?.version ?? '';

  useEffect(() => {
    if (phase !== 'idle') {
      return;
    }
    logExperiencePreviewEvent(
      logOnce,
      LicenseManagerImpressionEvent.ExperienceOverviewPromptImpressionEvent,
      analyticsContext,
      `${agreementCandidateId}:prompt`,
    );
  }, [agreementCandidateId, analyticsContext, logOnce, phase]);

  useEffect(() => {
    if (phase !== 'ready' && phase !== 'unavailable' && phase !== 'error') {
      return;
    }
    logExperiencePreviewEvent(
      logOnce,
      LicenseManagerImpressionEvent.ExperienceOverviewResultImpressionEvent,
      { ...analyticsContext, status: phase, version },
      `${agreementCandidateId}:${phase}`,
    );
  }, [agreementCandidateId, analyticsContext, logOnce, phase, version]);

  const { isError, refetch } = overviewQuery;
  const handleGenerateClick = useCallback(() => {
    logExperiencePreviewEvent(
      logEvent,
      LicenseManagerClickEvent.ExperienceOverviewGenerateClickEvent,
      analyticsContext,
    );
    setGenerateState({ candidateId: agreementCandidateId, isDurationElapsed: false });
    markRevealed();
    if (isError) {
      void refetch();
    }
  }, [agreementCandidateId, analyticsContext, isError, logEvent, markRevealed, refetch]);

  const feedbackThanks = tPendingTranslation(
    'Thanks for your feedback',
    'Confirmation toast after reporting a description',
    translationKey('Label.ExperienceOverviewReportThanks', TranslationNamespace.AgreementsManager),
  );
  const handleReportClick = useCallback(() => {
    logExperiencePreviewEvent(
      logEvent,
      LicenseManagerClickEvent.ExperienceOverviewReportClickEvent,
      { ...analyticsContext, version },
    );
    enqueueNeutralSnackbar(feedbackThanks);
  }, [analyticsContext, enqueueNeutralSnackbar, feedbackThanks, logEvent, version]);

  const heading = tPendingTranslation(
    'Experience overview',
    'Heading for the generated description of an experience on the License Manager match details page',
    translationKey('Heading.ExperienceOverview', TranslationNamespace.AgreementsManager),
  );
  const prompt = tPendingTranslation(
    'Generate a single description based on in-game information used to scan this game.',
    'Placeholder text shown before the IP holder clicks Generate',
    translationKey('Label.ExperienceOverviewPrompt', TranslationNamespace.AgreementsManager),
  );
  const unavailable = tPendingTranslation(
    'No overview is available for this experience.',
    'Empty state when we cannot generate a description',
    translationKey('Label.ExperienceOverviewUnavailable', TranslationNamespace.AgreementsManager),
  );
  const generateLabel = tPendingTranslation(
    'Generate',
    'Button that generates the description',
    translationKey('Action.GenerateExperienceOverview', TranslationNamespace.AgreementsManager),
  );
  const generatingLabel = tPendingTranslation(
    'Generating',
    'Button label while the description is generating',
    translationKey('Label.GeneratingExperienceOverview', TranslationNamespace.AgreementsManager),
  );
  const reportLabel = tPendingTranslation(
    'Report description',
    'Button to report a problem with the generated description',
    translationKey('Action.ReportExperienceOverview', TranslationNamespace.AgreementsManager),
  );

  let boxContent: React.ReactNode;
  switch (phase) {
    case 'checking':
    case 'loading':
      boxContent = (
        <div aria-busy='true'>
          <Skeleton animate variant='text' />
          <Skeleton animate variant='text' />
        </div>
      );
      break;
    case 'error':
      boxContent = (
        <Typography className={OVERVIEW_TEXT_CLASS} color='error'>
          {translate('Error.LoadingData')}
        </Typography>
      );
      break;
    case 'unavailable':
      boxContent = (
        <Typography className={`${OVERVIEW_TEXT_CLASS} content-muted`}>{unavailable}</Typography>
      );
      break;
    case 'ready':
      boxContent = overview?.sections.map((section) => (
        <div key={section.key} className='flex flex-col gap-xsmall'>
          {section.title && (
            <Typography variant='subtitle1' component='h4' className='margin-none'>
              {section.title}
            </Typography>
          )}
          <Typography className={OVERVIEW_TEXT_CLASS} whiteSpace='pre-wrap'>
            {section.text}
          </Typography>
        </div>
      ));
      break;
    case 'idle':
      boxContent = (
        <Typography className={`${OVERVIEW_TEXT_CLASS} content-muted`}>{prompt}</Typography>
      );
  }

  let actionButton: React.ReactNode = null;
  if (phase === 'idle' || phase === 'error') {
    actionButton = (
      <Button
        variant='Standard'
        size='Small'
        icon='icon-regular-cursor-stars'
        onClick={handleGenerateClick}>
        {generateLabel}
      </Button>
    );
  } else if (phase === 'loading') {
    actionButton = (
      <Button variant='Standard' size='Small' isLoading isDisabled>
        {generatingLabel}
      </Button>
    );
  } else if (phase === 'ready') {
    actionButton = (
      <Button variant='Alert' size='Small' onClick={handleReportClick}>
        {reportLabel}
      </Button>
    );
  }

  return (
    <div className='flex flex-col gap-small'>
      <Typography variant='h6' component='h3'>
        {heading}
      </Typography>
      <div
        className={`${OVERVIEW_BOX_CLASS} ${
          phase === 'unavailable' ? 'width-fit max-width-full self-start' : ''
        }`}
        aria-live='polite'>
        {boxContent}
      </div>
      {actionButton && <div>{actionButton}</div>}
    </div>
  );
};

export default ExperienceOverviewSection;
