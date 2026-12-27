import type { FunctionComponent } from 'react';
import React from 'react';
import { TableBody, TableHeader, TableRow } from '@rbx/foundation-ui';
import { useLocalization, useTranslationWithNamespace } from '@rbx/intl';
import type { GetDetailedGuidelinesResponseV2 } from '../../clients/experienceGuidelinesService';
import type { PreviewSubmissionsResponse } from '../../clients/experienceQuestionnaire';
import ExpandableText from '../../components/shared/ExpandableText';
import {
  QuestionnaireCard,
  QuestionnaireCardList,
} from '../../components/shared/QuestionnaireCard';
import {
  QUESTIONNAIRE_TABLE_TEXT_CLASS_NAME,
  QuestionnaireTable,
  QuestionnaireTableCell,
  QuestionnaireTableHeaderCell,
} from '../../components/shared/QuestionnaireTable';
import RatingIcon from '../../components/shared/RatingIcon';
import { CONTENT_UNRATED } from '../../constants/links';
import { TranslationNamespace } from '../../constants/translationNamespaces';
import useIsBelowMediumViewport from '../../hooks/useIsBelowMediumViewport';
import { authorityIDByRegion, authorityIDToEffectiveDate } from './constants';

// Truncate to two lines. The webkit tags are needed to make the ellipsis work, text-truncate-end and max-height:2lh alone won't do the job
const SUMMARY_DESCRIPTORS_CLASS_NAME =
  'block text-truncate-end [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2]';

interface IarcSummaryTableProps {
  detailedGuidelines?: GetDetailedGuidelinesResponseV2;
  proposedPreview?: PreviewSubmissionsResponse;
  /**
   * Fits Studio's embedded preview without scrolling: a 30/32/38% split instead of 15/15/70%, and
   * descriptors clamped to three lines with Show more instead of two lines.
   */
  isEmbedded?: boolean;
}

const IarcSummaryTable: FunctionComponent<IarcSummaryTableProps> = ({
  detailedGuidelines,
  proposedPreview,
  isEmbedded = false,
}) => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.DeveloperQuestionnaire);
  const { locale } = useLocalization();
  const isMobile = useIsBelowMediumViewport();
  const ageRecommendationDetails = detailedGuidelines?.ageRecommendationDetails;
  const detailedAgeRecommendation =
    ageRecommendationDetails?.ageRecommendationSummary?.ageRecommendation;
  const proposedAgeRecommendation =
    proposedPreview?.ageRecommendationDetails?.summary?.ageRecommendation;
  const selectedAgeRecommendation = proposedPreview
    ? proposedAgeRecommendation
    : detailedAgeRecommendation;
  const contentMaturity = detailedAgeRecommendation?.contentMaturity;
  const isUnrated = !proposedPreview && (!contentMaturity || contentMaturity === CONTENT_UNRATED);
  const rating = isUnrated
    ? '—'
    : translate('Label.RobloxMaturityRating', {
        rating: selectedAgeRecommendation?.displayName ?? '',
      });
  const descriptors = proposedPreview
    ? (proposedPreview.ageRecommendationDetails?.descriptorUsages
        ?.map((usage) => usage.descriptor?.displayName)
        .filter((label): label is string => Boolean(label))
        .join(', ') ?? '')
    : (ageRecommendationDetails?.experienceDescriptorUsages?.items
        ?.map((usage) => usage.descriptorDisplayName)
        .filter((label): label is string => Boolean(label))
        .join(', ') ?? '');

  const iarcProducts = proposedPreview
    ? proposedPreview.robloxProducts
    : detailedGuidelines?.robloxProducts;
  const australiaIarcRating = iarcProducts
    ?.flatMap((product) => product.iarcProduct?.ratingList ?? [])
    .find((iarcRating) => iarcRating.ratingAuthorityID === authorityIDByRegion.Australia);
  const australiaEffectiveDate = australiaIarcRating?.ratingAuthorityID
    ? authorityIDToEffectiveDate[australiaIarcRating.ratingAuthorityID]
    : undefined;
  const formattedAustraliaEffectiveDate = australiaEffectiveDate
    ? new Intl.DateTimeFormat(locale ?? undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(australiaEffectiveDate)
    : '';
  const australiaRating = australiaIarcRating?.localizedDisplayText ?? '';
  const australiaDescriptors =
    australiaIarcRating?.descriptorList
      ?.map((descriptor) => descriptor.localizedDisplayText ?? descriptor.descriptorText)
      .filter((label): label is string => Boolean(label))
      .join(', ') ?? '';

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
  const clampedTextClassName = `${QUESTIONNAIRE_TABLE_TEXT_CLASS_NAME} ${SUMMARY_DESCRIPTORS_CLASS_NAME}`;
  const renderDescriptors = (text: string) =>
    isEmbedded ? (
      <ExpandableText text={text} className={QUESTIONNAIRE_TABLE_TEXT_CLASS_NAME} />
    ) : (
      <span className={clampedTextClassName}>{text}</span>
    );

  const australiaRatingIcon = australiaIarcRating?.ageRatingIconUrl && (
    <RatingIcon
      src={australiaIarcRating.ageRatingIconUrl}
      alt={australiaIarcRating.ageRatingShortText ?? ''}
    />
  );

  // Studio's embedded preview already splits its Summary columns to fit narrow panels (see
  // `isEmbedded`), and Studio has no separate phone layout.
  if (isMobile && !isEmbedded) {
    const australiaRegion = australiaIarcRating?.localizedRegionText || '—';
    return (
      <QuestionnaireCardList>
        <QuestionnaireCard
          title={translate('Label.GlobalRating')}
          subtitle={rating}
          sections={[{ label: translate('TableHead.Descriptors'), content: descriptors || '—' }]}
        />
        {australiaIarcRating && (
          <QuestionnaireCard
            title={
              formattedAustraliaEffectiveDate
                ? translate('Label.RegionEffectiveDate', {
                    region: australiaRegion,
                    date: formattedAustraliaEffectiveDate,
                  })
                : australiaRegion
            }
            subtitle={australiaRating}
            leading={australiaRatingIcon}
            sections={[
              { label: translate('TableHead.Descriptors'), content: australiaDescriptors || '—' },
            ]}
          />
        )}
        {restrictedLocationNames.length > 0 && (
          <QuestionnaireCard title={restrictedLocationsLabel} body={restrictedReasonLabel} />
        )}
      </QuestionnaireCardList>
    );
  }

  return (
    <QuestionnaireTable>
      {isEmbedded ? (
        <colgroup>
          <col className='[width:30%]' />
          <col className='[width:32%]' />
          <col className='[width:38%]' />
        </colgroup>
      ) : (
        <colgroup>
          <col className='[width:15%]' />
          <col className='[width:15%]' />
          <col className='[width:70%]' />
        </colgroup>
      )}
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
            <span className={QUESTIONNAIRE_TABLE_TEXT_CLASS_NAME}>
              {translate('Label.GlobalRating')}
            </span>
          </QuestionnaireTableCell>
          <QuestionnaireTableCell>
            <span className={QUESTIONNAIRE_TABLE_TEXT_CLASS_NAME}>{rating}</span>
          </QuestionnaireTableCell>
          <QuestionnaireTableCell>{renderDescriptors(descriptors)}</QuestionnaireTableCell>
        </TableRow>
        {australiaIarcRating && (
          <TableRow>
            <QuestionnaireTableCell>
              <span className={QUESTIONNAIRE_TABLE_TEXT_CLASS_NAME}>
                {translate('Label.RegionEffectiveDate', {
                  region: australiaIarcRating.localizedRegionText ?? '',
                  date: formattedAustraliaEffectiveDate,
                })}
              </span>
            </QuestionnaireTableCell>
            <QuestionnaireTableCell>
              {/* Embedded, the rating wraps beside its icon instead of dropping below it. */}
              <div
                className={
                  isEmbedded ? 'flex items-start gap-small' : 'flex wrap items-center gap-small'
                }>
                {australiaRatingIcon}
                <span className={QUESTIONNAIRE_TABLE_TEXT_CLASS_NAME}>{australiaRating}</span>
              </div>
            </QuestionnaireTableCell>
            <QuestionnaireTableCell>
              {renderDescriptors(australiaDescriptors)}
            </QuestionnaireTableCell>
          </TableRow>
        )}
        {restrictedLocationNames.length > 0 && (
          <TableRow>
            <QuestionnaireTableCell>
              <span className={QUESTIONNAIRE_TABLE_TEXT_CLASS_NAME}>
                {restrictedLocationsLabel}
              </span>
            </QuestionnaireTableCell>
            <QuestionnaireTableCell colSpan={2}>
              <span
                className={isEmbedded ? QUESTIONNAIRE_TABLE_TEXT_CLASS_NAME : clampedTextClassName}>
                {restrictedReasonLabel}
              </span>
            </QuestionnaireTableCell>
          </TableRow>
        )}
      </TableBody>
    </QuestionnaireTable>
  );
};

export default IarcSummaryTable;
