import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { V2Beta1ModerationStatus } from '@rbx/client-experience-guidelines-service/v1';
import { Alert, Button, Tabs, TabsList, TabsTrigger, TabsContent } from '@rbx/foundation-ui';
import { withTranslation, useTranslation, useLocalization } from '@rbx/intl';
import { MetadataStatus } from '../../clients/experienceQuestionnaire';
import Link from '../../components/shared/Link';
import { TranslationNamespace } from '../../constants/translationNamespaces';
import type { ActivityEvent } from '../../interfaces/types';
import {
  useActivityLog,
  useActivityLogById,
  useDetailedGuidelinesV2,
  useMetadataStatus,
  useQuestionnairePublishStatusList,
} from '../../utils/queries';
import ModerationFeedbackDialog from './ModerationFeedbackDialog';
import RatingsContent, { type BadgeStatus } from './RatingsContent';
import Timeline from './Timeline';

const CONTENT_RATINGS_DOCS_URL =
  'https://create.roblox.com/docs/production/publishing/content-ratings';

/** A real link (Ctrl/middle-click work) for an `Alert` action that opens in a new tab. */
const newTabLink = (href: string, label: string) => (
  <a href={href} target='_blank' rel='noopener noreferrer'>
    {label}
  </a>
);

interface QuestionnaireOverviewV2Props {
  universeId: number;
  onStartQuestionnaire: () => void;
  showSubmissionSuccessAlert: boolean;
  onDismissSubmissionSuccessAlert: () => void;
  isOverEighteenQuestionnaire: boolean;
}

const QuestionnaireOverviewV2: FunctionComponent<QuestionnaireOverviewV2Props> = ({
  universeId,
  onStartQuestionnaire,
  showSubmissionSuccessAlert,
  onDismissSubmissionSuccessAlert,
  isOverEighteenQuestionnaire,
}) => {
  const { translate, translateHTML } = useTranslation();
  const { locale } = useLocalization();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('ratings');
  const [showInfoBanner, setShowInfoBanner] = useState(true);
  const [showModerationBanner, setShowModerationBanner] = useState(true);
  const [isModerationDialogOpen, setIsModerationDialogOpen] = useState(false);
  const deepLinkHandled = useRef(false);
  const [deepLinkEvent, setDeepLinkEvent] = useState<ActivityEvent | null>(null);

  const activityLogId =
    typeof router.query.activityLogId === 'string' ? router.query.activityLogId : undefined;

  const { data: activityEvents = [] } = useActivityLog(universeId);
  const { data: deepLinkActivityData } = useActivityLogById(universeId, activityLogId);

  useEffect(() => {
    if (deepLinkHandled.current || !activityLogId || !deepLinkActivityData) {
      return;
    }
    deepLinkHandled.current = true;
    setActiveTab('activity');
    setDeepLinkEvent(deepLinkActivityData);
  }, [activityLogId, deepLinkActivityData]);

  const handleSelectedEventChange = useCallback(
    async (event: ActivityEvent | null) => {
      const { activityLogId: _removed, ...restQuery } = router.query;
      await router.replace(
        {
          pathname: router.pathname,
          query: event ? { ...restQuery, activityLogId: event.id } : restQuery,
        },
        undefined,
        { shallow: true },
      );
    },
    [router],
  );
  const { data: detailedGuidelines } = useDetailedGuidelinesV2(universeId);
  const { data: metadataStatusData } = useMetadataStatus(universeId);
  const { data: publishStatusListData, isLoading: isPublishStatusLoading } =
    useQuestionnairePublishStatusList(universeId);

  const { ratingsStatus, nonCompliantRegionStatus } = useMemo<{
    ratingsStatus: BadgeStatus;
    nonCompliantRegionStatus: BadgeStatus;
  }>(() => {
    const statuses = publishStatusListData?.statuses;
    if (!statuses || statuses.length === 0) {
      return { ratingsStatus: 'NotStarted', nonCompliantRegionStatus: 'NotStarted' };
    }

    const latestStatus = statuses[0];
    const externalState = latestStatus.externalState?.toLowerCase();

    let derivedRatingsStatus: BadgeStatus = 'NotStarted';
    if (externalState === 'assigned') {
      derivedRatingsStatus = 'Assigned';
    } else if (externalState === 'pending') {
      derivedRatingsStatus = 'Pending';
    } else if (externalState === 'rejected') {
      derivedRatingsStatus = 'Rejected';
    }

    return {
      ratingsStatus: derivedRatingsStatus,
      nonCompliantRegionStatus: derivedRatingsStatus,
    };
  }, [publishStatusListData]);
  const isMetadataIncomplete = metadataStatusData?.status === MetadataStatus.Incomplete;

  const moderation = detailedGuidelines?.moderation;
  const hasModerationFeedback = moderation?.moderationStatus === V2Beta1ModerationStatus.Rejected;

  return (
    <div className='flex flex-col gap-xxlarge'>
      {showSubmissionSuccessAlert && (
        <Alert
          severity='Success'
          variant='Feedback'
          onDismiss={onDismissSubmissionSuccessAlert}
          closeLabel={translate('Action.Close' /* in TranslationNamespace.Controls */)}>
          {/* One inline run: the Alert message is a flex row, which drops a bare space between spans. */}
          <span>
            <span className='text-label-medium content-emphasis'>
              {translate('Alert.QuestionnaireSubmittedTitle')}
            </span>{' '}
            {translate('Alert.QuestionnaireSubmittedResponse')}
          </span>
        </Alert>
      )}

      {showInfoBanner && (
        <Alert
          severity='Info'
          variant='Feedback'
          primaryActionLabel={translate('Action.ViewDetails')}
          primaryActionLinkTarget={newTabLink(
            CONTENT_RATINGS_DOCS_URL,
            translate('Action.ViewDetails'),
          )}
          onDismiss={() => setShowInfoBanner(false)}
          closeLabel={translate('Action.Close' /* in TranslationNamespace.Controls */)}>
          {translate('Description.IARCQuestionnaireOverviewBannerMarch')}
        </Alert>
      )}

      {hasModerationFeedback && showModerationBanner && (
        <Alert
          severity='Warning'
          variant='Feedback'
          primaryActionLabel={translate(
            'Action.LearnMore' /* in TranslationNamespace.DeveloperQuestionnaire */,
          )}
          primaryActionLinkTarget={newTabLink(
            CONTENT_RATINGS_DOCS_URL,
            translate('Action.LearnMore' /* in TranslationNamespace.DeveloperQuestionnaire */),
          )}
          onDismiss={() => setShowModerationBanner(false)}
          closeLabel={translate('Action.Close' /* in TranslationNamespace.Controls */)}>
          {detailedGuidelines?.submitBy
            ? translate(
                'Description.ModerationBannerWillBeUnrated' /* in TranslationNamespace.DeveloperQuestionnaire */,
                {
                  moderationGracePeriodEnd: new Intl.DateTimeFormat(locale ?? undefined, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  }).format(new Date(detailedGuidelines.submitBy)),
                },
              )
            : translate(
                'Description.ModerationBannerUnrated' /* in TranslationNamespace.DeveloperQuestionnaire */,
              )}
        </Alert>
      )}

      {isMetadataIncomplete && (
        <Alert
          severity='Warning'
          variant='System'
          hasCloseAffordance={false}
          primaryActionLabel={translate('Action.AddNow')}
          primaryActionLinkTarget={newTabLink(
            `/dashboard/creations/experiences/${universeId}/configure`,
            translate('Action.AddNow'),
          )}>
          <span className='flex flex-col'>
            <span className='text-label-medium content-emphasis'>
              {translate('Alert.QuestionnaireMetadataIncompleteTitle')}
            </span>
            <span>{translate('Alert.QuestionnaireMetadataIncompleteMessage')}</span>
          </span>
        </Alert>
      )}

      <h1 className='text-heading-large margin-none'>
        {translate('Heading.MaturityAndComplianceQuestionnaireV2')}
      </h1>

      <div>
        <span className='text-body-medium'>
          {translateHTML('Description.IARCQuestionnaireOverviewMarch', [
            {
              opening: 'maturityRatingLinkStart',
              closing: 'maturityRatingLinkEnd',
              content(chunks: React.ReactNode) {
                return (
                  <Link
                    href='https://create.roblox.com/docs/production/publishing/content-ratings'
                    target='_blank'>
                    {chunks}
                  </Link>
                );
              },
            },
          ])}
        </span>
      </div>

      <div className='flex gap-small items-center'>
        <Button
          onClick={onStartQuestionnaire}
          size='Medium'
          variant='Emphasis'
          isDisabled={isMetadataIncomplete}
          isLoading={isPublishStatusLoading}>
          {translate(ratingsStatus === 'NotStarted' ? 'Action.GetRating' : 'Action.GetANewRating')}
        </Button>
        {hasModerationFeedback && (
          <Button onClick={() => setIsModerationDialogOpen(true)} size='Medium' variant='Standard'>
            {translate(
              'Action.ReviewModeratorFeedback' /* in TranslationNamespace.DeveloperQuestionnaire */,
            )}
          </Button>
        )}
      </div>

      {hasModerationFeedback && moderation && (
        <ModerationFeedbackDialog
          open={isModerationDialogOpen}
          onClose={() => setIsModerationDialogOpen(false)}
          moderation={moderation}
        />
      )}

      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        size='Large'
        variant='Contained'
        fitBehavior='Fit'>
        <TabsList>
          <TabsTrigger value='ratings'>{translate('Tab.Ratings')}</TabsTrigger>
          <TabsTrigger value='activity'>{translate('Tab.Activity')}</TabsTrigger>
        </TabsList>
        <TabsContent value='ratings'>
          <RatingsContent
            ratingsStatus={ratingsStatus}
            nonCompliantRegionStatus={nonCompliantRegionStatus}
            detailedGuidelines={detailedGuidelines ?? undefined}
            isOverEighteenQuestionnaire={isOverEighteenQuestionnaire}
          />
        </TabsContent>
        <TabsContent value='activity'>
          <Timeline
            events={activityEvents}
            initialSelectedEvent={deepLinkEvent}
            onSelectedEventChange={handleSelectedEventChange}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default withTranslation(QuestionnaireOverviewV2, [
  TranslationNamespace.Navigation,
  TranslationNamespace.DeveloperQuestionnaire,
  TranslationNamespace.Error,
  // `Action.Close` for the alerts' and the moderation feedback dialog's close buttons.
  TranslationNamespace.Controls,
]);
