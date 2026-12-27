import type { FunctionComponent, ReactElement } from 'react';
import React, { useMemo } from 'react';
import { V1Beta1ModerationStatus as ModerationStatus } from '@rbx/client-experience-guidelines-service/v1';
import { Button } from '@rbx/foundation-ui';
import { withTranslation, useTranslation } from '@rbx/intl';
import {
  GUIDELINES_TRANSLATION_KEYS,
  CONTENT_MATURITY_TRANSLATION_KEYS,
  PROGRESS_STATES,
} from '../constants/questionnaireConstants';
import { TranslationNamespace } from '../constants/translationNamespaces';
import ExperienceGuidelinesTables from '../containers/ExperienceGuidelinesTables';
import useQuestionnaireErrorToast from '../hooks/useQuestionnaireErrorToast';
import type { TranslationKeys } from '../interfaces/types';
import {
  extractAgeDisplayNameFromEGS,
  extractExperienceDescriptorsFromEGSAgeRecommendation,
  convertRestrictedCountries,
} from '../utils/experienceRestrictionsUtils';
import { useDetailedGuidelines } from '../utils/queries';
import ModerationInformation from './ModerationInformation';
import QuestionnairePreviewCommonText from './QuestionnairePreviewCommonText';
import FailureView from './shared/FailureView';
import QuestionnaireSubmissionState from './SubmissionState';

export interface QuestionnaireProgressProps {
  onClick: () => void;
  universeId: number;
  progressState: 'submitted' | 'started' | 'not_started';
  submissionState: QuestionnaireSubmissionState;
  isContentMaturityEnabled: boolean;
  isIncreaseMaturityEnabled: boolean;
  /** Hides the inline action for hosts that render it themselves, e.g. in a dialog footer. */
  isActionHidden?: boolean;
  /** Replaces the built-in increase-maturity dialog; see `AgeRecommendationTable`. */
  onIncreaseMaturity?: VoidFunction;
  /** Shown under the guidelines tables, e.g. the latest Build pre-fill rating. */
  estimatedRating?: ReactElement | null;
}

const reloadPage = () => window.location.reload();

const QuestionnaireProgress: FunctionComponent<
  React.PropsWithChildren<QuestionnaireProgressProps>
> = ({
  onClick,
  universeId,
  progressState,
  submissionState,
  isContentMaturityEnabled,
  isIncreaseMaturityEnabled,
  isActionHidden = false,
  onIncreaseMaturity,
  estimatedRating,
}) => {
  const { translate, translateHTML } = useTranslation();
  // `QuestionnaireContainer` awaits this same query in its gate, so this is cache-warm on mount.
  // Deliberately no loading branch here — that would put a second spinner on the page. If that
  // request failed, don't refetch it on mount: that put the container back into loading, which
  // unmounted this and refetched again on the next mount.
  const { data: guidelines, error } = useDetailedGuidelines(universeId, { retryOnMount: false });
  useQuestionnaireErrorToast(error);

  // A failed lookup leaves no data (a 404 resolves to `null` instead). The tables would then fall
  // back to an unrated experience with no restrictions, so they show a failure message instead of
  // a wrong summary. The rest of the page stays, so the questionnaire can still be started.
  const hasGuidelinesLoadError = error != null && guidelines === undefined;
  const creatorOverrides = guidelines?.creatorOverrides ?? null;
  const submitBy = guidelines?.submitBy ?? null;
  const moderation = guidelines?.moderation ?? null;

  // Memoised because the extractors build fresh objects, and these are props on a subtree.
  const { ageDisplay, ageContentDescriptors, restrictedCountries } = useMemo(() => {
    const ageRecommendation = guidelines?.ageRecommendationDetails ?? null;
    return {
      ageDisplay: extractAgeDisplayNameFromEGS(ageRecommendation),
      ageContentDescriptors:
        extractExperienceDescriptorsFromEGSAgeRecommendation(ageRecommendation),
      restrictedCountries: convertRestrictedCountries(guidelines?.restrictedCountries ?? []),
    };
  }, [guidelines]);

  // TODO (UCS-719): Remove PROGRESS_STATES.SUBMITTED when we fully depend on UCS-719
  const getTranslationKeysGuidelines = (): TranslationKeys => {
    // Progress state refers to wheter or not a questionnaire submission is in progress when guidelines is enabled
    // and it refers to submission in progress and submitted states when guidelines is disabled
    // submission state solely tries to understand the versioning of a questionnaire and which one was last answered
    // and if thats the most recent version

    if (progressState === PROGRESS_STATES.STARTED) {
      // For the case where guidelines are active and a new submission is still in progress
      if (submissionState === QuestionnaireSubmissionState.SubmittedCurrentVersion) {
        return {
          ...GUIDELINES_TRANSLATION_KEYS.SUBMITTED_NEW_VERSION_STARTED,
        };
      }
      return {
        ...GUIDELINES_TRANSLATION_KEYS.STARTED,
      };
    }
    if (submissionState === QuestionnaireSubmissionState.SubmittedNone) {
      return {
        ...GUIDELINES_TRANSLATION_KEYS.NOT_STARTED,
      };
    }
    if (submissionState === QuestionnaireSubmissionState.SubmittedOldVersion) {
      return {
        ...GUIDELINES_TRANSLATION_KEYS.SUBMITTED_OLD_VERSION,
      };
    }
    return {
      ...GUIDELINES_TRANSLATION_KEYS.SUBMITTED_NEW_VERSION,
    };
  };

  const getTranslationKeysMaturity = (): TranslationKeys => {
    // Progress state refers to wheter or not a questionnaire submission is in progress when guidelines is enabled
    // and it refers to submission in progress and submitted states when guidelines is disabled
    // submission state solely tries to understand the versioning of a questionnaire and which one was last answered
    // and if thats the most recent version

    if (progressState === PROGRESS_STATES.STARTED) {
      // For the case where guidelines are active and a new submission is still in progress
      if (submissionState === QuestionnaireSubmissionState.SubmittedCurrentVersion) {
        return {
          ...CONTENT_MATURITY_TRANSLATION_KEYS.SUBMITTED_NEW_VERSION_STARTED,
        };
      }
      return {
        ...CONTENT_MATURITY_TRANSLATION_KEYS.STARTED,
      };
    }
    if (submissionState === QuestionnaireSubmissionState.SubmittedNone) {
      return {
        ...CONTENT_MATURITY_TRANSLATION_KEYS.NOT_STARTED,
      };
    }
    if (submissionState === QuestionnaireSubmissionState.SubmittedOldVersion) {
      return {
        ...CONTENT_MATURITY_TRANSLATION_KEYS.SUBMITTED_OLD_VERSION,
      };
    }
    return {
      ...CONTENT_MATURITY_TRANSLATION_KEYS.SUBMITTED_NEW_VERSION,
    };
  };

  const translationKeys = isContentMaturityEnabled
    ? getTranslationKeysMaturity()
    : getTranslationKeysGuidelines();

  return (
    <section>
      <div className='flex flex-col width-full height-full max-width-[700px] min-width-0 margin-top-small'>
        {hasGuidelinesLoadError ? (
          <FailureView
            variant='Embedded'
            message={translate('Message.FailedToLoadPage')}
            onReload={reloadPage}
          />
        ) : (
          <ExperienceGuidelinesTables
            universeId={universeId}
            restrictedCountries={restrictedCountries}
            ageDisplay={ageDisplay}
            ageContentDescriptors={ageContentDescriptors}
            creatorOverrides={creatorOverrides}
            isContentMaturityEnabled={isContentMaturityEnabled}
            isIncreaseMaturityEnabled={isIncreaseMaturityEnabled}
            onIncreaseMaturity={onIncreaseMaturity}
          />
        )}
        {estimatedRating}
        <div className='padding-bottom-small'>
          <h2 className='text-heading-small content-emphasis margin-none'>
            {moderation?.moderationStatus === ModerationStatus.Rejected
              ? translateHTML(GUIDELINES_TRANSLATION_KEYS.SUBMITTED_REJECTED.titleKey, [
                  {
                    opening: 'redColorStart',
                    closing: 'redColorEnd',
                    content(chunks) {
                      return <span className='content-system-alert'>{chunks}</span>;
                    },
                  },
                ])
              : translate(translationKeys.titleKey)}
          </h2>
        </div>
        {moderation?.moderationStatus === ModerationStatus.Rejected && (
          <div className='margin-bottom-small'>
            <ModerationInformation
              submitBy={submitBy ?? ''}
              moderation={moderation}
              isContentMaturityEnabled={isContentMaturityEnabled}
            />
          </div>
        )}
        <div className='margin-bottom-medium'>
          <QuestionnairePreviewCommonText
            isContentMaturityEnabled={isContentMaturityEnabled}
            hasTopMargin={false}
            isBodyLarge
          />
        </div>
        {isActionHidden ? null : (
          <div>
            <Button onClick={onClick} variant='Emphasis' size='Large'>
              {translate(translationKeys.buttonKey)}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
};

export default withTranslation(QuestionnaireProgress, [
  TranslationNamespace.DeveloperQuestionnaire,
  // `Message.FailedToLoadPage` for the failure view.
  TranslationNamespace.Error,
]);
