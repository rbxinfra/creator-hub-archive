import type { CSSProperties, FunctionComponent, ReactNode } from 'react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Accordion,
  AccordionItem,
  AccordionItemContent,
  AccordionItemTrigger,
  Alert,
  Button,
} from '@rbx/foundation-ui';
import { withTranslation, useLocalization, useTranslation } from '@rbx/intl';
import ContextBanner from '../../../components/ContextBanner';
import FailureView from '../../../components/shared/FailureView';
import Link from '../../../components/shared/Link';
import PageLoading from '../../../components/shared/PageLoading';
import {
  ACCORDION_DIVIDER_CLASS_NAME,
  ACCORDION_TRIGGER_CLASS_NAME,
  POLICY_API_LINKS,
} from '../../../constants/questionnaireConstants';
import { TranslationNamespace } from '../../../constants/translationNamespaces';
import useQuestionnaireToast from '../../../hooks/useQuestionnaireToast';
import { usePublishQuestionnaires, usePreviewMultiQuestionnaireV2 } from '../../../utils/queries';
import {
  fetchQuestionnairePublishStatusIds,
  waitForQuestionnairePublishStatus,
} from '../../../utils/questionnairePublishStatus';
import EmbeddedPreviewContent from './EmbeddedPreviewContent';
import {
  getPreviewPolicies,
  getSortedPreviewRatings,
  RESTRICTED_CONTENT_POLICY_URL,
  RESTRICTED_MINIMUM_AGE,
} from './questionnairePreviewData';
import {
  PreviewIarcRatingsTable,
  PreviewMaturityRatingTable,
  PreviewRegionalLimitationsTable,
  PreviewVersionsTable,
} from './QuestionnairePreviewTables';
import QuestionnaireStepFooter from './QuestionnaireStepFooter';
import type { TQuestionnaireStepperLayout } from './questionnaireStepperLayout';
import StepActionBarPortal from './StepActionBarPortal';
import StepLoadFallback from './StepLoadFallback';

interface QuestionnairePreviewV2Props {
  universeId: number;
  mainQuestionnaireId: string;
  additionalQuestionnaireId: string;
  /** Called after a successful publish; the publish button stays loading until it settles. */
  onPublish: () => void | Promise<void>;
  onBack: () => void;
  onCancel: () => void;
  actionBarContainer?: HTMLElement | null;
  isOverEighteenQuestionnaire: boolean;
  /** `Embedded` waits for the submission to register before `onPublish` and locks exits meanwhile. */
  layout?: TQuestionnaireStepperLayout;
  /** Reports whether publishing is in flight. */
  onBusyChange?: (isBusy: boolean) => void;
  /** Called when the preview, not its loading or failure view, shows. */
  onContentShown?: () => void;
  /** `Embedded` only: `Submit` saves the rating without the publish copy. */
  submitAction?: 'Publish' | 'Submit';
  /** `Embedded` only: when false, the host runs age verification next, so the action continues. */
  canSkipAgeVerification?: boolean;
}

enum PreviewPage {
  VersionsTable,
  MaturityLabelsAndRatings,
}

const gridContentStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr)',
  gap: 'var(--gap-large)',
};

const QuestionnairePreviewV2: FunctionComponent<QuestionnairePreviewV2Props> = ({
  universeId,
  mainQuestionnaireId,
  additionalQuestionnaireId,
  onPublish,
  onBack,
  onCancel,
  actionBarContainer,
  isOverEighteenQuestionnaire,
  layout = 'Page',
  onBusyChange,
  onContentShown,
  submitAction = 'Publish',
  canSkipAgeVerification = true,
}) => {
  const isEmbedded = layout === 'Embedded';
  const queryClient = useQueryClient();
  const [currentPage, setCurrentPage] = useState<PreviewPage>(PreviewPage.VersionsTable);
  const { showToastError } = useQuestionnaireToast();
  const { locale } = useLocalization();
  const { translate, translateHTML, translateWithNamespace } = useTranslation();
  // These keys live in the questionnaire namespace, not `CreatorDashboard.Error`.
  const showUnexpectedError = useCallback(() => {
    showToastError(
      translateWithNamespace(TranslationNamespace.DeveloperQuestionnaire, 'Error.Unexpected'),
      translateWithNamespace(TranslationNamespace.DeveloperQuestionnaire, 'Message.PleaseTryAgain'),
    );
  }, [showToastError, translateWithNamespace]);

  const isU18 = !isOverEighteenQuestionnaire;

  const {
    mutateAsync: previewMultiQuestionnaire,
    data: preview,
    isPending: isPreviewPending,
    isError: isPreviewError,
    isSuccess: isPreviewSuccess,
  } = usePreviewMultiQuestionnaireV2(universeId);

  const requestPreview = useCallback(() => {
    previewMultiQuestionnaire({
      questionnaireIds: [mainQuestionnaireId, additionalQuestionnaireId],
      localeCode: locale,
    }).catch(() => {
      // The embedded failure view already reports the error and offers a retry.
      if (!isEmbedded) {
        showUnexpectedError();
      }
    });
  }, [
    additionalQuestionnaireId,
    isEmbedded,
    locale,
    mainQuestionnaireId,
    previewMultiQuestionnaire,
    showUnexpectedError,
  ]);

  const previewRequestedRef = useRef(false);
  useEffect(() => {
    if (!mainQuestionnaireId || !additionalQuestionnaireId || previewRequestedRef.current) {
      return;
    }
    previewRequestedRef.current = true;
    requestPreview();
  }, [additionalQuestionnaireId, mainQuestionnaireId, requestPreview]);

  const policies = getPreviewPolicies(preview);
  const ageRecommendation = preview?.ageRecommendationDetails?.summary?.ageRecommendation;
  const isRestricted = (ageRecommendation?.minimumAge ?? 0) >= RESTRICTED_MINIMUM_AGE;
  const sortedRatings = getSortedPreviewRatings(preview);

  const { mutateAsync: publishQuestionnaires, isPending: isPublishing } =
    usePublishQuestionnaires(universeId);
  const [isFinishing, setIsFinishing] = useState(false);
  // Retries never republish a successful publish or re-poll a confirmed one; they call `onPublish`.
  const hasPublishedRef = useRef(false);
  const hasConfirmedRef = useRef(false);
  const existingStatusIdsRef = useRef<ReadonlySet<number>>(new Set());

  const handlePublish = async () => {
    if (!mainQuestionnaireId || !additionalQuestionnaireId) {
      showUnexpectedError();
      return;
    }

    setIsFinishing(true);
    onBusyChange?.(true);
    try {
      if (!hasPublishedRef.current) {
        if (isEmbedded) {
          existingStatusIdsRef.current = await fetchQuestionnairePublishStatusIds(
            queryClient,
            universeId,
          );
        }
        await publishQuestionnaires({
          mainQuestionnaireId,
          additionalQuestionnaireId,
        });
        hasPublishedRef.current = true;
      }
      if (isEmbedded && !hasConfirmedRef.current) {
        const outcome = await waitForQuestionnairePublishStatus(queryClient, {
          universeId,
          mainQuestionnaireId,
          additionalQuestionnaireId,
          existingStatusIds: existingStatusIdsRef.current,
        });
        if (outcome === 'failed') {
          hasPublishedRef.current = false;
          showUnexpectedError();
          return;
        }
        // A timeout means the status list is slow, not that the successful publish failed.
        hasConfirmedRef.current = true;
      }
      await onPublish();
    } catch {
      showUnexpectedError();
    } finally {
      onBusyChange?.(false);
      setIsFinishing(false);
    }
  };
  const isSubmitting = isPublishing || isFinishing;
  const isSubmitDisabled = isSubmitting || !!preview?.disableSubmitButton;

  useEffect(() => {
    if (isPreviewSuccess) {
      onContentShown?.();
    }
  }, [isPreviewSuccess, onContentShown]);

  if (isEmbedded) {
    // Covers the idle render before the request starts, as well as loading and failure.
    if (!preview) {
      return (
        <StepLoadFallback
          isLoading={!isPreviewError || isPreviewPending}
          onRetry={requestPreview}
          onBack={onBack}
          onCancel={onCancel}
          actionBarContainer={actionBarContainer}
        />
      );
    }

    // Mirrors V1: a host that verifies age next continues to it, and `Submit` only saves the rating.
    let submitLabel = translate('Button.Continue');
    let disclaimer: string | undefined;
    if (submitAction === 'Submit') {
      submitLabel = translate('Button.Submit');
    } else if (canSkipAgeVerification) {
      submitLabel = translate('Button.SubmitAndPublish');
      disclaimer = translateWithNamespace(
        TranslationNamespace.DeveloperQuestionnaire,
        'Description.SubmitAndPublish',
      );
    }

    return (
      <>
        <EmbeddedPreviewContent
          preview={preview}
          isOverEighteenQuestionnaire={isOverEighteenQuestionnaire}
        />
        <StepActionBarPortal container={actionBarContainer}>
          <QuestionnaireStepFooter
            onCancel={onCancel}
            cancelVariant='Button'
            description={disclaimer}
            isExitDisabled={isSubmitting}
            primaryAction={{
              label: submitLabel,
              onClick: () => {
                void handlePublish();
              },
              isDisabled: isSubmitDisabled,
              isLoading: isSubmitting,
            }}
          />
        </StepActionBarPortal>
      </>
    );
  }

  const handleContinue = () => {
    setCurrentPage(PreviewPage.MaturityLabelsAndRatings);
  };

  const handleBackToVersions = () => {
    setCurrentPage(PreviewPage.VersionsTable);
  };

  const hasPolicies = policies.length > 0;
  const isVersionsPage = hasPolicies && currentPage === PreviewPage.VersionsTable;

  if (isPreviewPending) {
    return <PageLoading />;
  }

  if (isPreviewError) {
    return (
      <FailureView
        message={translate('Message.FailedToLoadPage')}
        onReload={() => window.location.reload()}
      />
    );
  }

  const actionBar = (
    <div className='flex justify-between items-center gap-medium padding-top-medium'>
      <div className='flex items-center gap-medium'>
        <Button variant='Utility' size='Medium' onClick={onCancel}>
          {translate('Button.Cancel')}
        </Button>
        {!isVersionsPage && isSubmitting && (
          <span className='text-body-small content-muted'>{translate('Progress.Publishing')}</span>
        )}
      </div>
      <div className='flex gap-small'>
        {isVersionsPage ? (
          <>
            <Button variant='Utility' size='Medium' onClick={onBack}>
              {translate('Button.Back')}
            </Button>
            <Button variant='Emphasis' size='Medium' onClick={handleContinue}>
              {translate('Button.Continue')}
            </Button>
          </>
        ) : (
          <>
            <Button
              variant='Utility'
              size='Medium'
              onClick={hasPolicies ? handleBackToVersions : onBack}>
              {translate('Button.Back')}
            </Button>
            <Button
              variant='Emphasis'
              size='Medium'
              onClick={handlePublish}
              isDisabled={isSubmitDisabled}
              isLoading={isSubmitting}>
              {translate('Action.Send')}
            </Button>
          </>
        )}
      </div>
    </div>
  );

  return (
    <>
      <div className='flex flex-col gap-xxlarge width-full min-width-0 clip'>
        {isVersionsPage ? (
          <>
            <div style={gridContentStyle}>
              <h2 className='text-heading-small content-emphasis margin-none'>
                {translate('Title.ReviewQuestionnaireVersionsMarch')}
              </h2>
              <p className='text-body-large content-emphasis margin-none'>
                {translate('Description.ReviewQuestionnaireVersionsMarch')}
              </p>
            </div>

            <PreviewVersionsTable policies={policies} />
          </>
        ) : (
          <div className='flex flex-col gap-medium'>
            {isRestricted && (
              <Alert
                severity='Warning'
                variant='System'
                hasCloseAffordance={false}
                primaryActionLabel={translate('Action.LearnMore')}
                primaryActionLinkTarget={
                  <a href={RESTRICTED_CONTENT_POLICY_URL} target='_blank' rel='noopener noreferrer'>
                    {translate('Action.LearnMore')}
                  </a>
                }>
                {translate('Description.RestrictedContentPreview')}
              </Alert>
            )}
            <Accordion size='Large' isContained className='gap-medium'>
              <AccordionItem defaultOpen className={ACCORDION_DIVIDER_CLASS_NAME}>
                <AccordionItemTrigger className={ACCORDION_TRIGGER_CLASS_NAME}>
                  <span className='text-heading-small content-emphasis'>
                    {translate('Title.PreviewContentMaturityRatings')}
                  </span>
                </AccordionItemTrigger>
                <AccordionItemContent className='padding-x-medium'>
                  <div style={gridContentStyle}>
                    <p className='text-body-large content-emphasis margin-none'>
                      {translate('Description.RobloxMaturityLabel')}
                    </p>

                    <PreviewMaturityRatingTable preview={preview} />
                  </div>
                </AccordionItemContent>
              </AccordionItem>

              <AccordionItem defaultOpen className={ACCORDION_DIVIDER_CLASS_NAME}>
                <AccordionItemTrigger className={ACCORDION_TRIGGER_CLASS_NAME}>
                  <span className='text-heading-small content-emphasis'>
                    {translate('Title.PreviewIARCRatings')}
                  </span>
                </AccordionItemTrigger>
                <AccordionItemContent className='padding-x-medium'>
                  <div style={gridContentStyle}>
                    <p className='text-body-large content-emphasis margin-none'>
                      {translateHTML('Description.ReviewRatingsMarch', [
                        {
                          opening: 'PolicyServiceApiLinkStart',
                          closing: 'PolicyServiceApiLinkEnd',
                          content(chunks: ReactNode) {
                            return (
                              <Link href={POLICY_API_LINKS} target='_blank'>
                                {chunks}
                              </Link>
                            );
                          },
                        },
                      ])}
                    </p>

                    {isU18 && (
                      <ContextBanner
                        description={translateWithNamespace(
                          TranslationNamespace.DeveloperQuestionnaire,
                          'Description.U18IARCUnsupported',
                        )}
                        linkLabel={translate('Action.LearnMore')}
                        linkHref={RESTRICTED_CONTENT_POLICY_URL}
                      />
                    )}

                    <PreviewIarcRatingsTable ratings={sortedRatings} />
                  </div>
                </AccordionItemContent>
              </AccordionItem>

              <AccordionItem defaultOpen className={ACCORDION_DIVIDER_CLASS_NAME}>
                <AccordionItemTrigger className={ACCORDION_TRIGGER_CLASS_NAME}>
                  <span className='text-heading-small content-emphasis'>
                    {translate('Title.PreviewRegionalLimitations')}
                  </span>
                </AccordionItemTrigger>
                <AccordionItemContent className='padding-x-medium'>
                  <div style={gridContentStyle}>
                    <p className='text-body-large content-emphasis margin-none'>
                      {translateHTML('Description.NonCompliantRegions', [
                        {
                          opening: 'policyApisLinkStart',
                          closing: 'policyApisLinkEnd',
                          content(chunks) {
                            return (
                              <Link
                                href='https://create.roblox.com/docs/reference/engine/classes/PolicyService'
                                target='_blank'>
                                {chunks}
                              </Link>
                            );
                          },
                        },
                      ])}
                    </p>

                    <PreviewRegionalLimitationsTable
                      restrictedCountries={preview?.restrictedCountries ?? []}
                    />
                  </div>
                </AccordionItemContent>
              </AccordionItem>
            </Accordion>
          </div>
        )}
      </div>
      <StepActionBarPortal container={actionBarContainer}>{actionBar}</StepActionBarPortal>
    </>
  );
};

export default withTranslation(QuestionnairePreviewV2, [
  TranslationNamespace.Navigation,
  TranslationNamespace.DeveloperQuestionnaire,
  TranslationNamespace.Error,
]);
