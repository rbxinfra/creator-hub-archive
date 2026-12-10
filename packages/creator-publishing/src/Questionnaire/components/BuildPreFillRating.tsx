import type { FunctionComponent } from 'react';
import React from 'react';
import type {
  V1Beta1ExperienceDescriptorUsage as ExperienceDescriptorUsage,
  V1Beta1GetBuildPreFillRatingResponse as GetBuildPreFillRatingResponse,
} from '@rbx/client-experience-guidelines-service/v1';
import { clsx } from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';

export interface BuildPreFillRatingProps {
  rating: GetBuildPreFillRatingResponse;
}

const getDisplayedDescriptors = (
  rating: GetBuildPreFillRatingResponse,
): ExperienceDescriptorUsage[] => {
  const seen = new Set<string>();
  const usages = [
    ...(rating.ageRecommendationDetails?.experienceDescriptorUsages?.items ?? []),
    ...(rating.restrictedCountries ?? []).flatMap(
      (country) => country.experienceDescriptorUsages ?? [],
    ),
  ];
  return usages.filter((usage) => {
    if (usage.contains === false || !usage.descriptorDisplayName) {
      return false;
    }
    const key = usage.name ?? usage.descriptorDisplayName;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
};

/** Shows the maturity label and descriptors from the latest rated Build pre-fill run. */
const BuildPreFillRating: FunctionComponent<BuildPreFillRatingProps> = ({ rating }) => {
  const { translate } = useTranslation();
  const { locale } = useLocalization();
  const ageRecommendation =
    rating.ageRecommendationDetails?.ageRecommendationSummary?.ageRecommendation;
  const descriptors = getDisplayedDescriptors(rating);

  return (
    <section className='flex flex-col gap-small padding-y-large'>
      <h3
        className={clsx(
          'text-title-large content-emphasis margin-none',
          locale === Locale.English && 'capitalize',
        )}>
        {translate('Title.PreviewContentMaturityRatings')}
      </h3>
      <div className='grid gap-medium [grid-template-columns:repeat(2,minmax(0,1fr))]'>
        <div className='flex flex-col gap-xxsmall min-width-0'>
          <span className='text-body-medium content-default'>
            {translate('Title.ContentMaturityBracket')}
          </span>
          <span className='text-title-medium content-emphasis'>
            {ageRecommendation?.displayName ?? translate('Guidelines.UnratedDisplayName')}
          </span>
        </div>
        <div className='flex flex-col gap-xxsmall min-width-0'>
          <span className='text-body-medium content-default'>
            {translate('TableHead.Descriptors')}
          </span>
          <div className='text-title-medium content-emphasis'>
            {descriptors.length > 0
              ? descriptors.map((usage) => (
                  <div key={usage.name}>{usage.descriptorDisplayName}</div>
                ))
              : translate('Message.NoFeatures')}
          </div>
        </div>
      </div>
    </section>
  );
};

export default BuildPreFillRating;
