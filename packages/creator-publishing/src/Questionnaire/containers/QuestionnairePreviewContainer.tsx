import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useState } from 'react';
import type {
  V1Beta1ExperienceDescriptor as ExperienceGuidelinesDescriptor,
  V1Beta1GetDetailedGuidelinesResponse,
  V1Beta1CreatorOverrides as CreatorOverrides,
} from '@rbx/client-experience-guidelines-service/v1';
import type {
  Response,
  PreviewSubmissionResponse,
  RestrictedCountry,
} from '@rbx/client-experience-questionnaire/v1';
import { Button } from '@rbx/foundation-ui';
import { useTranslation, useLocalization } from '@rbx/intl';
import { Alert, Grid, Typography } from '@rbx/ui';
import experienceGuidelinesClient from '../clients/experienceGuidelinesService';
import experienceQuestionnaireClient from '../clients/experienceQuestionnaire';
import QuestionnairePreviewCommonText from '../components/QuestionnairePreviewCommonText';
import SeventeenPlusRestrictedCountriesText from '../components/SeventeenPlusRestrictedCountriesText';
import Link from '../components/shared/Link';
import PageLoading from '../components/shared/PageLoading';
import useQuestionnaireToast from '../hooks/useQuestionnaireToast';
import networkRequestManager from '../implementations/QuestionnaireNetworkRequestManager';
import useMarkdownParser from '../parser/useMarkdownParser';
import {
  extractExperienceDescriptorsFromEQSAgeRecommendation,
  extractAgeDisplayNameFromEQS,
} from '../utils/experienceRestrictionsUtils';
import convertToRobloxLocale from '../utils/localizationHelper';
import useExperienceGuidelinesStyles from './ExperienceGuidelines.styles';
import ExperienceGuidelinesTables from './ExperienceGuidelinesTables';

const RESTRICTED_MINIMUM_AGE = 18;
const RESTRICTED_CONTENT_POLICY_ARTICLE = '15869919570708-Restricted-Content-Policy';

export interface QuestionnairePreviewContainerProps {
  universeId: number;
  questionnaireId: string;
  questionnaireResponse: Response;
  onEdit: () => void;
  attemptSubmit: () => void;
  isSaving: boolean;
  moveBackAScreen: () => void;
  isContentMaturityEnabled: boolean;
  isIncreaseMaturityEnabled: boolean;
}

const QuestionnairePreviewContainer: FunctionComponent<
  React.PropsWithChildren<QuestionnairePreviewContainerProps>
> = ({
  universeId,
  questionnaireId,
  questionnaireResponse,
  onEdit,
  attemptSubmit,
  isSaving,
  moveBackAScreen,
  isContentMaturityEnabled,
  isIncreaseMaturityEnabled,
}) => {
  const { parseText } = useMarkdownParser();
  const { translate } = useTranslation();
  const {
    classes: { sectionLabel, mainGrid },
  } = useExperienceGuidelinesStyles();
  const { showToastUserError } = useQuestionnaireToast();
  const { locale } = useLocalization();
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitDisabled, setIsSubmitDisabled] = useState<boolean>(false);
  const [previewInfoMessage, setPreviewInfoMessage] = useState<string>();
  const [previewWarningMessage, setPreviewWarningMessage] = useState<string>();
  const [previewErrorMessage, setPreviewErrorMessage] = useState<string>();

  const [ageContentDescriptors, setAgeContentDescriptors] = useState<
    ExperienceGuidelinesDescriptor[]
  >([]);
  const [ageDisplay, setAgeDisplay] = useState<string | null>(null);
  const [minimumAge, setMinimumAge] = useState<number | null>(null);
  const [restrictedCountries, setRestrictedCountries] = useState<RestrictedCountry[]>([]);

  const [creatorOverrides, setCreatorOverrides] = useState<CreatorOverrides | null>(null);

  const getAndSetCurrentGuidelines = useCallback(async () => {
    try {
      const currentDetailedGuidelines =
        await networkRequestManager.attemptNetworkRequestWithRetry<V1Beta1GetDetailedGuidelinesResponse>(
          () => experienceGuidelinesClient.getDetailedGuidelines(universeId),
        );

      setCreatorOverrides(currentDetailedGuidelines.creatorOverrides ?? null);
    } catch {
      throw new Error(`Unable to get current guidelines.`);
    }
  }, [universeId]);

  const attemptGetQuestionnairePreview = useCallback(
    async (localQuestionnaireResponse: Response) => {
      try {
        const localeCode = convertToRobloxLocale(locale);
        const previewResponseObj =
          await networkRequestManager.attemptNetworkRequestWithRetry<PreviewSubmissionResponse>(
            () =>
              experienceQuestionnaireClient.getSubmissionPreview(
                universeId,
                questionnaireId,
                localQuestionnaireResponse,
                localeCode,
              ),
          );

        setRestrictedCountries(previewResponseObj?.restrictedCountries ?? []);

        const ageRecommendationDetailsFound = previewResponseObj.ageRecommendationDetails ?? null;
        setAgeContentDescriptors(
          extractExperienceDescriptorsFromEQSAgeRecommendation(ageRecommendationDetailsFound),
        );
        setAgeDisplay(extractAgeDisplayNameFromEQS(ageRecommendationDetailsFound));
        setMinimumAge(
          ageRecommendationDetailsFound?.summary?.ageRecommendation?.minimumAge ?? null,
        );

        await getAndSetCurrentGuidelines();

        if (previewResponseObj.userErrorMessage) {
          setPreviewErrorMessage(previewResponseObj.userErrorMessage);
        }

        if (previewResponseObj.userWarningMessage) {
          setPreviewWarningMessage(previewResponseObj.userWarningMessage);
        }

        if (previewResponseObj.userInfoMessage) {
          setPreviewInfoMessage(previewResponseObj.userInfoMessage);
        }

        if (previewResponseObj.disableSubmitButton) {
          setIsSubmitDisabled(true);
        }
      } catch (e) {
        moveBackAScreen();
        networkRequestManager.handleNetworkRequestFailure(e, showToastUserError);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- NOTE(jcountryman, 2/6/24): Turned off to check in code. Codeowners is responsible for triaging issue.
    [universeId, questionnaireId, getAndSetCurrentGuidelines, showToastUserError],
  );

  const handleSubmit = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
      attemptSubmit();
    },
    [attemptSubmit],
  );

  useEffect(() => {
    // Should run once at beginning to call a series of network requests gathering preview data
    async function beginFetchData() {
      setIsLoading(true);
      await attemptGetQuestionnairePreview(questionnaireResponse);
      setIsLoading(false);
    }
    // This effect is only intended to be triggered when the subpage is first
    // loaded with a new response. However, with a new change to force the
    // landing to update whenever we save/submit a new response to the server,
    // this code is also triggered on submit. This check prevents that from
    // happening, which also prevents a 400 error toast.
    if (!isSaving) {
      void beginFetchData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- NOTE(jcountryman, 2/6/24): Turned off to check in code. Codeowners is responsible for triaging issue.
  }, [JSON.stringify(questionnaireResponse), attemptGetQuestionnairePreview]);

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
      {translate('Action.LearnMore')}
    </Link>
  );

  return (
    <section>
      <Grid container direction='column' className={mainGrid}>
        <Grid item className='margin-bottom-small'>
          <>
            <Typography variant='h2' className={sectionLabel}>
              {translate('Title.GuidelinesPreview')}
            </Typography>
            <ExperienceGuidelinesTables
              universeId={universeId}
              restrictedCountries={restrictedCountries}
              ageDisplay={ageDisplay}
              ageContentDescriptors={ageContentDescriptors}
              creatorOverrides={creatorOverrides}
              isContentMaturityEnabled={isContentMaturityEnabled}
              isIncreaseMaturityEnabled={isIncreaseMaturityEnabled}
            />
            <QuestionnairePreviewCommonText isContentMaturityEnabled={isContentMaturityEnabled} />
            {isRestricted ? (
              // The service's info message already explains the 18+ consequences, so it becomes the
              // restricted-content warning rather than a second alert.
              <Grid item className='margin-bottom-small'>
                <Alert severity='warning' variant='standard'>
                  {previewInfoMessage ? (
                    <>
                      <Typography>{parseText(previewInfoMessage)}</Typography>
                      <Typography>{learnMoreLink}</Typography>
                    </>
                  ) : (
                    <Typography>
                      {translate('Description.RestrictedContentPreview')} {learnMoreLink}
                    </Typography>
                  )}
                </Alert>
              </Grid>
            ) : (
              previewInfoMessage && (
                <Grid item className='margin-bottom-small'>
                  <Alert severity='info' variant='standard'>
                    <Typography>{parseText(previewInfoMessage)}</Typography>
                  </Alert>
                </Grid>
              )
            )}
          </>
        </Grid>
        {minimumAge === 18 && ( // Bug fix for UCS-2219
          <Grid item className='margin-bottom-small'>
            <SeventeenPlusRestrictedCountriesText
              isContentMaturityEnabled={isContentMaturityEnabled}
            />
          </Grid>
        )}
        {previewErrorMessage && (
          <Grid item className='margin-bottom-small'>
            <Alert severity='error' variant='standard'>
              <Typography>{parseText(previewErrorMessage)}</Typography>
            </Alert>
          </Grid>
        )}
        {previewWarningMessage && (
          <Grid item className='margin-bottom-small'>
            <Alert severity='warning' variant='standard'>
              <Typography>{parseText(previewWarningMessage)}</Typography>
            </Alert>
          </Grid>
        )}
        <div className='flex gap-small margin-top-small'>
          <Button
            isDisabled={isSubmitDisabled || isSaving}
            onClick={handleSubmit}
            variant='Emphasis'
            size='Large'
            isLoading={isSaving}>
            {translate('Button.SubmitAndPublish')}
          </Button>
          <Button isDisabled={isSaving} onClick={onEdit} variant='Standard' size='Large'>
            {translate('Button.BackToEdit')}
          </Button>
        </div>
      </Grid>
    </section>
  );
};

export default QuestionnairePreviewContainer;
