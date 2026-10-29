import type { FunctionComponent } from 'react';
import React from 'react';
import { TableBody, TableHeader, TableRow } from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import type { GetDetailedGuidelinesResponseV2 } from '../../clients/experienceGuidelinesService';
import type { PreviewSubmissionsResponse } from '../../clients/experienceQuestionnaire';
import {
  QuestionnaireTable,
  QuestionnaireTableCell,
  QuestionnaireTableHeaderCell,
} from '../../components/shared/QuestionnaireTable';
import { CONTENT_UNRATED } from '../../constants/links';
import { TranslationNamespace } from '../../constants/translationNamespaces';

// IARC Classification Board rating authority ID.
const AUSTRALIA_RATING_AUTHORITY_ID = 7;

interface IarcSummaryTableProps {
  detailedGuidelines?: GetDetailedGuidelinesResponseV2;
  proposedPreview?: PreviewSubmissionsResponse;
}

const IarcSummaryTable: FunctionComponent<IarcSummaryTableProps> = ({
  detailedGuidelines,
  proposedPreview,
}) => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.DeveloperQuestionnaire);
  const ageRecommendationDetails = detailedGuidelines?.ageRecommendationDetails;
  const detailedAgeRecommendation =
    ageRecommendationDetails?.ageRecommendationSummary?.ageRecommendation;
  const proposedAgeRecommendation =
    proposedPreview?.ageRecommendationDetails?.summary?.ageRecommendation;
  let detailedRating = '';
  if (detailedAgeRecommendation) {
    const isUnrated =
      !detailedAgeRecommendation.contentMaturity ||
      detailedAgeRecommendation.contentMaturity === CONTENT_UNRATED;
    detailedRating = isUnrated ? '—' : (detailedAgeRecommendation.displayNameWithHeaderShort ?? '');
  }
  const rating = proposedPreview ? (proposedAgeRecommendation?.displayName ?? '') : detailedRating;
  const descriptors = proposedPreview
    ? (proposedPreview.ageRecommendationDetails?.descriptorUsages
        ?.map((usage) => usage.descriptor?.displayName)
        .filter((label): label is string => Boolean(label))
        .join(', ') ?? '')
    : (ageRecommendationDetails?.experienceDescriptorUsages?.items
        ?.map((usage) => usage.descriptorDisplayName)
        .filter((label): label is string => Boolean(label))
        .join(', ') ?? '');

  const proposedAustraliaRestriction = proposedPreview?.restrictedCountries?.find(
    (country) => country.countryCode === 'AU',
  );
  const detailedAustraliaRestriction = detailedGuidelines?.restrictedCountries?.find(
    (country) => country.countryCode === 'AU',
  );
  const iarcProducts = proposedPreview
    ? proposedPreview.robloxProducts
    : detailedGuidelines?.robloxProducts;
  const australiaIarcRating = iarcProducts
    ?.flatMap((product) => product.iarcProduct?.ratingList ?? [])
    .find((iarcRating) => iarcRating.ratingAuthorityID === AUSTRALIA_RATING_AUTHORITY_ID);
  const australiaRating = australiaIarcRating?.localizedDisplayText ?? '';
  const australiaDescriptors = proposedPreview
    ? (proposedAustraliaRestriction?.displayDescriptorName ?? '')
    : (detailedAustraliaRestriction?.experienceDescriptorUsages
        ?.map((usage) => usage.descriptorDisplayName)
        .filter((label): label is string => Boolean(label))
        .join(', ') ?? '');

  const restrictedCountries = proposedPreview
    ? (proposedPreview.restrictedCountries ?? [])
        .filter((country) => country.countryCode !== 'AU')
        .map((country) => ({
          name: country.displayCountryName ?? '',
          descriptors: country.displayDescriptorName ? [country.displayDescriptorName] : [],
        }))
    : (detailedGuidelines?.restrictedCountries ?? [])
        .filter((country) => country.countryCode !== 'AU')
        .map((country) => ({
          name: country.countryDisplayName ?? '',
          descriptors:
            country.experienceDescriptorUsages
              ?.map((usage) => usage.descriptorDisplayName)
              .filter((label): label is string => Boolean(label)) ?? [],
        }));
  const restrictedLocationNames = restrictedCountries
    .map((country) => country.name)
    .filter((name): name is string => Boolean(name));
  const restrictedDescriptors = [
    ...new Set(restrictedCountries.flatMap((country) => country.descriptors)),
  ].join(', ');
  const restrictedLocationsLabel = (() => {
    const numberOfRestrictedLocations = restrictedLocationNames.length;
    const getLocationParams = () => ({
      location1: restrictedLocationNames[0],
      location2: restrictedLocationNames[1],
    });

    switch (numberOfRestrictedLocations) {
      case 0:
        return '';
      case 1:
        return restrictedLocationNames[0];
      case 2:
        return translate('Label.TwoLocations', getLocationParams());
      case 3:
        return translate('Label.ThreeLocations', getLocationParams());
      default:
        return translate('Label.ManyLocations', {
          ...getLocationParams(),
          number: (numberOfRestrictedLocations - 2).toString(),
        });
    }
  })();
  const restrictedReasonLabel = translate('Label.OneRestrictedReason', {
    reason: restrictedDescriptors,
  });

  return (
    <QuestionnaireTable>
      <TableHeader>
        <TableRow>
          <QuestionnaireTableHeaderCell>{translate('Title.Location')}</QuestionnaireTableHeaderCell>
          <QuestionnaireTableHeaderCell>{translate('Label.Rating')}</QuestionnaireTableHeaderCell>
          <QuestionnaireTableHeaderCell>
            {translate('TableHead.Descriptors')}
          </QuestionnaireTableHeaderCell>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <QuestionnaireTableCell>
            <span className='text-body-medium'>{translate('Label.GlobalRating')}</span>
          </QuestionnaireTableCell>
          <QuestionnaireTableCell>
            <span className='text-body-medium'>{rating}</span>
          </QuestionnaireTableCell>
          <QuestionnaireTableCell>
            <span className='text-body-medium'>{descriptors}</span>
          </QuestionnaireTableCell>
        </TableRow>
        {australiaIarcRating && (
          <TableRow>
            <QuestionnaireTableCell>
              <span className='text-body-medium'>{australiaIarcRating.localizedRegionText}</span>
            </QuestionnaireTableCell>
            <QuestionnaireTableCell>
              <div className='flex wrap items-center gap-small'>
                {australiaIarcRating.ageRatingIconUrl && (
                  <img
                    src={australiaIarcRating.ageRatingIconUrl}
                    alt={australiaIarcRating.ageRatingShortText ?? ''}
                    className='height-[32px] width-[32px] radius-small'
                  />
                )}
                <span className='text-body-medium'>{australiaRating}</span>
              </div>
            </QuestionnaireTableCell>
            <QuestionnaireTableCell>
              <span className='text-body-medium'>{australiaDescriptors}</span>
            </QuestionnaireTableCell>
          </TableRow>
        )}
        {restrictedLocationNames.length > 0 && (
          <TableRow>
            <QuestionnaireTableCell>
              <span className='text-body-medium'>{restrictedLocationsLabel}</span>
            </QuestionnaireTableCell>
            <QuestionnaireTableCell colSpan={2}>
              <span className='text-body-medium'>{restrictedReasonLabel}</span>
            </QuestionnaireTableCell>
          </TableRow>
        )}
      </TableBody>
    </QuestionnaireTable>
  );
};

export default IarcSummaryTable;
