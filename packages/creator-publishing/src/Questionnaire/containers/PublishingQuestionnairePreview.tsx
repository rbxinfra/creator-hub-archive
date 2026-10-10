import type { FunctionComponent, ReactNode } from 'react';
import React, { useCallback, useEffect, useState } from 'react';
import type {
  V1Beta1ExperienceDescriptor as ExperienceGuidelinesDescriptor,
  V1Beta1GetDetailedGuidelinesResponse,
  V1Beta1CreatorOverrides as CreatorOverrides,
} from '@rbx/client-experience-guidelines-service/v1';
import type {
  PreviewSubmissionResponse,
  RestrictedCountry,
} from '@rbx/client-experience-questionnaire/v1';
import { Alert, Button } from '@rbx/foundation-ui';
import { Translate, useLocalization, useTranslation } from '@rbx/intl';
import experienceGuidelinesClient from '../clients/experienceGuidelinesService';
import experienceQuestionnaireClient from '../clients/experienceQuestionnaire';
import Link from '../components/shared/Link';
import PageLoading from '../components/shared/PageLoading';
import networkRequestManager from '../implementations/QuestionnaireNetworkRequestManager';
import type { ValidatedAnswer } from '../interfaces/types';
import useMarkdownParser from '../parser/useMarkdownParser';
import {
  extractAgeDisplayNameFromEQS,
  extractExperienceDescriptorsFromEQSAgeRecommendation,
} from '../utils/experienceRestrictionsUtils';
import convertToRobloxLocale from '../utils/localizationHelper';
import ExperienceGuidelinesTables from './ExperienceGuidelinesTables';

const NAMESPACE = 'CreatorDashboard.DeveloperQuestionnaire';
const PUBLISHING_NAMESPACE = 'CreatorDashboard.Publishing';

const POLICY_APIS_URL = 'https://create.roblox.com/docs/reference/engine/classes/PolicyService';

const RESTRICTED_MINIMUM_AGE = 18;
const RESTRICTED_CONTENT_POLICY_ARTICLE = '15869919570708-Restricted-Content-Policy';

export interface PublishingQuestionnairePreviewProps {
  universeId: number;
  questionnaireId: string;
  answers: ValidatedAnswer[];
  onBack: VoidFunction;
  onPublish: VoidFunction;
  isPublishing: boolean;
  isContentMaturityEnabled: boolean;
  isIncreaseMaturityEnabled: boolean;
  /** When false, submitting hands the creator on to facial age estimation instead of finishing. */
  canSkipAgeVerification?: boolean;
  /** `Dialog` leads the footer with the actions for a host dialog; `Standalone` trails with them. */
  variant?: 'Dialog' | 'Standalone';
  /** `Submit` saves the rating without publishing, so it drops the publish copy. */
  submitAction?: 'Publish' | 'Submit';
}

// The restricted-content warning uses the design's small body text instead of the parser's
// legacy typography; a service-provided heading keeps its emphasis at the same size.
const renderWarningText = (content: ReactNode, key: number, kind: 'body' | 'title') => (
  <span
    key={key}
    className={
      kind === 'title' ? 'text-caption-medium content-emphasis' : 'text-body-small content-default'
    }>
    {content}
  </span>
);

const PublishingQuestionnairePreview: FunctionComponent<PublishingQuestionnairePreviewProps> = ({
  universeId,
  questionnaireId,
  answers,
  onBack,
  onPublish,
  isPublishing,
  isContentMaturityEnabled,
  isIncreaseMaturityEnabled,
  canSkipAgeVerification = true,
  variant = 'Standalone',
  submitAction = 'Publish',
}) => {
  const isDialog = variant === 'Dialog';
  const isSubmitOnly = submitAction === 'Submit';
  const { translateWithNamespaceHTML } = useTranslation();
  const { parseText } = useMarkdownParser();
  const { locale } = useLocalization();
  const localeCode = convertToRobloxLocale(locale);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitDisabled, setIsSubmitDisabled] = useState(false);
  const [ageContentDescriptors, setAgeContentDescriptors] = useState<
    ExperienceGuidelinesDescriptor[]
  >([]);
  const [ageDisplay, setAgeDisplay] = useState<string | null>(null);
  const [minimumAge, setMinimumAge] = useState<number | null>(null);
  const [restrictedCountries, setRestrictedCountries] = useState<RestrictedCountry[]>([]);
  const [creatorOverrides, setCreatorOverrides] = useState<CreatorOverrides | null>(null);
  const [previewErrorMessage, setPreviewErrorMessage] = useState<string | null>(null);
  const [previewWarningMessage, setPreviewWarningMessage] = useState<string | null>(null);
  const [previewInfoMessage, setPreviewInfoMessage] = useState<string | null>(null);

  const loadPreview = useCallback(async () => {
    try {
      const previewResponse =
        await networkRequestManager.attemptNetworkRequestWithRetry<PreviewSubmissionResponse>(() =>
          experienceQuestionnaireClient.getSubmissionPreview(
            universeId,
            questionnaireId,
            { answers },
            localeCode,
          ),
        );

      const ageRecommendationDetails = previewResponse.ageRecommendationDetails ?? null;
      setRestrictedCountries(previewResponse.restrictedCountries ?? []);
      setAgeContentDescriptors(
        extractExperienceDescriptorsFromEQSAgeRecommendation(ageRecommendationDetails),
      );
      setAgeDisplay(extractAgeDisplayNameFromEQS(ageRecommendationDetails));
      setMinimumAge(ageRecommendationDetails?.summary?.ageRecommendation?.minimumAge ?? null);
      setPreviewErrorMessage(previewResponse.userErrorMessage ?? null);
      setPreviewWarningMessage(previewResponse.userWarningMessage ?? null);
      setPreviewInfoMessage(previewResponse.userInfoMessage ?? null);

      const currentGuidelines =
        await networkRequestManager.attemptNetworkRequestWithRetry<V1Beta1GetDetailedGuidelinesResponse>(
          () => experienceGuidelinesClient.getDetailedGuidelines(universeId),
        );
      setCreatorOverrides(currentGuidelines.creatorOverrides ?? null);

      setIsSubmitDisabled(Boolean(previewResponse.disableSubmitButton));
    } catch {
      // TODO: surface preview-load failures once questionnaire error states are designed.
      onBack();
    } finally {
      setIsLoading(false);
    }
  }, [universeId, questionnaireId, answers, localeCode, onBack]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- load preview state from network responses on mount
    void loadPreview();
  }, [loadPreview]);

  if (isLoading) {
    return <PageLoading />;
  }

  const isRestricted = (minimumAge ?? 0) >= RESTRICTED_MINIMUM_AGE;
  const learnMoreLink = (
    <Link
      href={`https://en.help.roblox.com/hc/${locale}/articles/${RESTRICTED_CONTENT_POLICY_ARTICLE}`}
      target='_blank'
      rel='noopener noreferrer'
      variant='Inline'
      underline='always'
      isExternal={false}>
      <Translate translationKey='Action.LearnMore' namespace={NAMESPACE} />
    </Link>
  );

  const boldTag = {
    opening: 'boldStart',
    closing: 'boldEnd',
    content: (chunks: ReactNode) => <span className='content-emphasis'>{chunks}</span>,
  };
  const contentMaturityBullet = translateWithNamespaceHTML(
    NAMESPACE,
    'Message.ImpactOfContentMaturityLabelPreview',
    [boldTag],
  );
  const regionalComplianceBullet = translateWithNamespaceHTML(
    NAMESPACE,
    'Message.ImpactOfMaturityRegionalCompliancePreview',
    [boldTag],
  );
  const policyApisLine = translateWithNamespaceHTML(NAMESPACE, 'Message.LearnAboutPolicyApis', [
    {
      opening: 'linkStart',
      closing: 'linkEnd',
      content: (chunks: ReactNode) => (
        <Link
          href={POLICY_APIS_URL}
          target='_blank'
          rel='noopener noreferrer'
          variant='Inline'
          isExternal={false}>
          {chunks}
        </Link>
      ),
    },
  ]);

  const publishDescription =
    canSkipAgeVerification && !isSubmitOnly ? (
      <span
        className={`text-body-small content-muted ${
          isDialog ? 'margin-left-auto' : '[margin-right:auto]'
        }`}>
        <Translate translationKey='Description.Publish' namespace={NAMESPACE} />
      </span>
    ) : null;
  const backButton = (
    <Button
      variant='Standard'
      size='Small'
      className='shrink-0'
      isDisabled={isPublishing}
      onClick={onBack}>
      <Translate translationKey='Button.Back' namespace={NAMESPACE} />
    </Button>
  );
  const publishButton = (
    <Button
      variant='Emphasis'
      size='Small'
      className='shrink-0'
      isDisabled={isSubmitDisabled || isPublishing}
      isLoading={isPublishing}
      onClick={onPublish}>
      {isSubmitOnly ? (
        <Translate translationKey='Button.Submit' namespace={NAMESPACE} />
      ) : canSkipAgeVerification ? (
        <Translate translationKey='Action.PublishOnRoblox' namespace={PUBLISHING_NAMESPACE} />
      ) : (
        <Translate translationKey='Button.Continue' namespace={NAMESPACE} />
      )}
    </Button>
  );

  return (
    <div
      className={`flex height-full width-full flex-col [box-sizing:border-box] gap-large ${
        isDialog ? '' : 'padding-large [.studio-webview_&]:padding-none'
      }`}>
      <span className='shrink-0 text-title-large content-emphasis [.studio-webview_&]:padding-x-xxlarge'>
        <Translate translationKey='Title.GuidelinesPreview' namespace={NAMESPACE} />
      </span>

      {/* In a Creator Hub dialog, match the page's thin grey scrollbar (`useScrollStyles`). */}
      <div
        className={`[flex-grow:1] [min-height:0] [overflow-y:auto] ${
          isDialog ? '[scrollbar-width:thin] [scrollbar-color:grey_transparent]' : ''
        }`}>
        {/* In a dialog, keep the content clear of the scrollbar. */}
        <div
          className={`flex flex-col gap-medium [.studio-webview_&]:padding-x-xxlarge ${
            isDialog ? 'padding-right-medium' : ''
          }`}>
          {previewErrorMessage && (
            <Alert severity='Error' variant='Feedback' hasCloseAffordance={false}>
              <div>{parseText(previewErrorMessage)}</div>
            </Alert>
          )}
          {previewWarningMessage && (
            <Alert severity='Warning' variant='Feedback' hasCloseAffordance={false}>
              <div>{parseText(previewWarningMessage)}</div>
            </Alert>
          )}
          {isRestricted ? (
            // The service's info message already explains the 18+ consequences, so it becomes the
            // restricted-content warning rather than a second alert; the fallback covers its absence.
            <Alert severity='Warning' variant='Feedback' hasCloseAffordance={false}>
              {previewInfoMessage ? (
                <div className='flex flex-col gap-xsmall text-body-small content-default'>
                  <div>{parseText(previewInfoMessage, { renderBody: renderWarningText })}</div>
                  <div>{learnMoreLink}</div>
                </div>
              ) : (
                <div className='text-body-small content-default'>
                  <Translate
                    translationKey='Description.RestrictedContentPreview'
                    namespace={NAMESPACE}
                  />{' '}
                  {learnMoreLink}
                </div>
              )}
            </Alert>
          ) : (
            previewInfoMessage && (
              <Alert severity='Info' variant='Feedback' hasCloseAffordance={false}>
                <div>{parseText(previewInfoMessage)}</div>
              </Alert>
            )
          )}
          <ExperienceGuidelinesTables
            universeId={universeId}
            restrictedCountries={restrictedCountries}
            ageDisplay={ageDisplay}
            ageContentDescriptors={ageContentDescriptors}
            creatorOverrides={creatorOverrides}
            isContentMaturityEnabled={isContentMaturityEnabled}
            isIncreaseMaturityEnabled={isIncreaseMaturityEnabled}
          />

          <span className='text-body-medium content-default'>
            <Translate
              translationKey='Message.ImpactOfContentMaturityPreview'
              namespace={NAMESPACE}
            />
          </span>
          <ul className='flex flex-col gap-small [list-style-type:disc] [padding-left:24px]'>
            <li className='[display:list-item] text-body-medium content-default'>
              {contentMaturityBullet}
            </li>
            <li className='[display:list-item] text-body-medium content-default'>
              {regionalComplianceBullet}
            </li>
          </ul>
          <span className='text-body-medium content-default'>{policyApisLine}</span>
        </div>
      </div>

      {isDialog ? (
        <div className='flex shrink-0 gap-small items-center'>
          {publishButton}
          {backButton}
          {publishDescription}
        </div>
      ) : (
        <div className='flex shrink-0 gap-small [align-items:center] [justify-content:flex-end] [.studio-webview_&]:padding-x-xxlarge'>
          {publishDescription}
          {backButton}
          {publishButton}
        </div>
      )}
    </div>
  );
};

export default PublishingQuestionnairePreview;
