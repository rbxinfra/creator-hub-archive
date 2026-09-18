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
import { Alert, Button, Icon, Link } from '@rbx/foundation-ui';
import { Translate, useLocalization, useTranslation } from '@rbx/intl';
import { Dialog, DialogTemplate } from '@rbx/ui';
import experienceGuidelinesClient from '../clients/experienceGuidelinesService';
import experienceQuestionnaireClient from '../clients/experienceQuestionnaire';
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

const POLICY_APIS_URL = 'https://create.roblox.com/docs/reference/engine/classes/PolicyService';

const STUDIO_WEB_VIEW_FRAME = 'height-full max-width-[640px]';

const RESTRICTED_MINIMUM_AGE = 18;

export interface QuestionnaireStudioPreviewProps {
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
}

const QuestionnaireStudioPreview: FunctionComponent<QuestionnaireStudioPreviewProps> = ({
  universeId,
  questionnaireId,
  answers,
  onBack,
  onPublish,
  isPublishing,
  isContentMaturityEnabled,
  isIncreaseMaturityEnabled,
  canSkipAgeVerification = true,
}) => {
  const { translate, translateWithNamespaceHTML } = useTranslation();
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
  const [currentAge, setCurrentAge] = useState<number | null>(null);
  const [restrictedCountries, setRestrictedCountries] = useState<RestrictedCountry[]>([]);
  const [creatorOverrides, setCreatorOverrides] = useState<CreatorOverrides | null>(null);
  const [previewErrorMessage, setPreviewErrorMessage] = useState<string | null>(null);
  const [previewWarningMessage, setPreviewWarningMessage] = useState<string | null>(null);
  const [previewInfoMessage, setPreviewInfoMessage] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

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
      setCurrentAge(
        currentGuidelines.ageRecommendationDetails?.ageRecommendationSummary?.ageRecommendation
          ?.minimumAge ?? null,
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

  /* oxlint-disable react/react-compiler -- fetch-on-mount effect: loadPreview sets state from the
     network responses, which the EffectSetState heuristic flags. This is the intended data-loading
     pattern (mirrors QuestionnairePreviewContainer). */
  useEffect(() => {
    void loadPreview();
  }, [loadPreview]);
  /* oxlint-enable react/react-compiler */

  const handlePublish = useCallback(() => {
    if (minimumAge === RESTRICTED_MINIMUM_AGE && currentAge !== RESTRICTED_MINIMUM_AGE) {
      setIsDialogOpen(true);
      return;
    }
    onPublish();
  }, [currentAge, minimumAge, onPublish]);

  const handleConfirmPublish = useCallback(() => {
    setIsDialogOpen(false);
    onPublish();
  }, [onPublish]);

  const closeDialog = useCallback(() => {
    setIsDialogOpen(false);
  }, []);

  if (isLoading) {
    return <PageLoading />;
  }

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
        <Link href={POLICY_APIS_URL} target='_blank' rel='noopener noreferrer' variant='Inline'>
          {chunks}
        </Link>
      ),
    },
  ]);

  return (
    <div
      className={`flex ${STUDIO_WEB_VIEW_FRAME} flex-col [box-sizing:border-box] gap-large padding-large [.studio-webview_&]:padding-none`}>
      <span className='shrink-0 text-title-large content-emphasis [.studio-webview_&]:padding-x-xxlarge'>
        <Translate translationKey='Title.GuidelinesPreview' namespace={NAMESPACE} />
      </span>

      <div className='[flex-grow:1] [min-height:0] [overflow-y:auto]'>
        <div className='flex flex-col gap-medium [.studio-webview_&]:padding-x-xxlarge'>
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
          {previewInfoMessage && (
            <Alert severity='Info' variant='Feedback' hasCloseAffordance={false}>
              <div>{parseText(previewInfoMessage)}</div>
            </Alert>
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

      <div className='flex shrink-0 gap-large [align-items:center] [justify-content:flex-end] [.studio-webview_&]:padding-x-xxlarge'>
        {canSkipAgeVerification ? (
          <span className='flex gap-xsmall [align-items:center] text-body-small content-muted [margin-right:auto]'>
            <Icon name='icon-regular-shield-check' size='Small' className='content-muted' />
            <Translate translationKey='Description.Publish' namespace={NAMESPACE} />
          </span>
        ) : null}
        <Button variant='Standard' size='Small' isDisabled={isPublishing} onClick={onBack}>
          <Translate translationKey='Button.BackToEdit' namespace={NAMESPACE} />
        </Button>
        <Button
          variant='Emphasis'
          size='Small'
          isDisabled={isSubmitDisabled || isPublishing}
          isLoading={isPublishing}
          onClick={handlePublish}>
          <Translate
            translationKey={canSkipAgeVerification ? 'Button.Publish' : 'Button.Continue'}
            namespace={NAMESPACE}
          />
        </Button>
      </div>

      <Dialog onClose={closeDialog} open={isDialogOpen}>
        <DialogTemplate
          cancelText={translate('Button.Cancel')}
          color='primaryBrand'
          confirmText={translate('Message.ConfirmRestrictedLabel')}
          content={translate('Message.RestrictedLabelWarningAge18Plus')}
          onCancel={closeDialog}
          onConfirm={handleConfirmPublish}
          title={translate('Title.ConfirmRestrictedLabel')}
          variant='alert'
        />
      </Dialog>
    </div>
  );
};

export default QuestionnaireStudioPreview;
