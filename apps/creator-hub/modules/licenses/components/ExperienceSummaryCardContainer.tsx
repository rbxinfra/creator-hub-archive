import type { FunctionComponent } from 'react';
import React, { useContext } from 'react';
import { useTranslation } from '@rbx/intl';
import { Grid, Typography } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useGetExperienceGuidelines } from '@modules/ip/license-manager/agreements/hooks/useGetExperienceGuidelines';
import { ContentTile, ContentType } from '@modules/ip/license-manager/components/ContentTile';
import {
  KeyValuePair,
  KeyValuePairContainer,
} from '@modules/ip/license-manager/components/KeyValuePair';
import { getCreatorDisplayName } from '@modules/ip/license-manager/utils/creatorName';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import SelectedCreatorContext from '../context/SelectedCreatorContext';
import { useGetExperienceDetails } from '../hooks/useGetExperienceDetails';
import { useLogCreatorLicenseRequestFailureOnce } from '../hooks/useLogCreatorLicenseRequestFailure';
import {
  CreatorLicenseRequestFailureOperation,
  CreatorLicenseRequestFailureStep,
} from '../utils/creatorLicenseRequestFailure';
import useCommonSummaryCardContainerStyles from './CommonSummaryCardContainer.styles';
import CommonSummaryCardContainerSkeleton from './CommonSummaryCardContainerSkeleton';

interface ExperienceSummaryCardContainerProps {
  experienceId: number;
  licenseId?: string;
  /** Rendered between the experience tile and content maturity (e.g. collaboration revenue targets). */
  creationDetailsContent?: React.ReactNode;
}

const ExperienceSummaryCardContainer: FunctionComponent<
  React.PropsWithChildren<ExperienceSummaryCardContainerProps>
> = ({ experienceId, licenseId, creationDetailsContent }) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { selectedCreator } = useContext(SelectedCreatorContext);
  const {
    classes: { summaryContainer },
  } = useCommonSummaryCardContainerStyles();

  const {
    data: experienceData,
    isPending: areExperienceDetailsPending,
    isError: hasExperienceDetailsError,
    error: experienceDetailsError,
  } = useGetExperienceDetails({ experienceId });
  const {
    data: experienceGuidelineData,
    isPending: areExperienceGuidelinesPending,
    isError: hasExperienceGuidelinesError,
    error: experienceGuidelinesError,
  } = useGetExperienceGuidelines({
    universeId: experienceId,
  });
  const couldNotLoadMaturityRating = tPendingTranslation(
    "Couldn't load content maturity",
    'Shown in place of an experience content maturity rating when that rating cannot be loaded.',
    translationKey('Label.CouldNotLoadMaturityRating', TranslationNamespace.Licenses),
  );
  const failureContext = {
    step: CreatorLicenseRequestFailureStep.SubmitApplication,
    licenseId,
    creatorId: selectedCreator?.creatorId,
    creatorType: selectedCreator?.creatorType,
    experienceId,
  };
  useLogCreatorLicenseRequestFailureOnce(
    hasExperienceDetailsError ? experienceDetailsError : null,
    {
      ...failureContext,
      operation: CreatorLicenseRequestFailureOperation.LoadExperienceSummary,
    },
  );
  useLogCreatorLicenseRequestFailureOnce(
    hasExperienceGuidelinesError ? experienceGuidelinesError : null,
    {
      ...failureContext,
      operation: CreatorLicenseRequestFailureOperation.LoadExperienceGuidelines,
    },
  );

  if (areExperienceDetailsPending || areExperienceGuidelinesPending) {
    return (
      <>
        <CommonSummaryCardContainerSkeleton testId='experience-summary-skeleton' />
        {creationDetailsContent != null && (
          <Grid container flexDirection='column' width='auto'>
            <Grid item>{creationDetailsContent}</Grid>
          </Grid>
        )}
      </>
    );
  }

  if (hasExperienceDetailsError || !experienceData) {
    return (
      <Grid
        container
        className={summaryContainer}
        marginTop={1}
        alignContent='center'
        justifyContent='center'>
        <Typography variant='body1' color='secondary'>
          {translate('Description.FailedToLoadExperience')}
        </Typography>
      </Grid>
    );
  }

  const experienceGuidelines = hasExperienceGuidelinesError
    ? couldNotLoadMaturityRating
    : (experienceGuidelineData ?? translate('Label.MaturityRatingNoneAvailable'));

  return (
    <Grid container flexDirection='column' width='auto'>
      <Grid item>
        <ContentTile
          header={experienceData.name}
          subheader={
            experienceData.creatorName
              ? getCreatorDisplayName(experienceData.creatorType, experienceData.creatorName)
              : ''
          }
          thumbnailTargetId={experienceData.universeId}
          type={ContentType.Universe}
        />
      </Grid>
      {creationDetailsContent != null && <Grid item>{creationDetailsContent}</Grid>}
      <Grid item>
        <KeyValuePairContainer>
          <KeyValuePair label={translate('Label.ContentMaturity')} value={experienceGuidelines} />
        </KeyValuePairContainer>
      </Grid>
    </Grid>
  );
};

export default ExperienceSummaryCardContainer;
