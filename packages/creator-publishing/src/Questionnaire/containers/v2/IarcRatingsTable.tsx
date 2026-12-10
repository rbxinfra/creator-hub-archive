import type { FunctionComponent } from 'react';
import React from 'react';
import { StatusIndicator, TableBody, TableHeader, TableRow } from '@rbx/foundation-ui';
import { useLocalization, useTranslationWithNamespace } from '@rbx/intl';
import type { GetDetailedGuidelinesResponseV2 } from '../../clients/experienceGuidelinesService';
import type { PreviewSubmissionsResponse } from '../../clients/experienceQuestionnaire';
import {
  QuestionnaireCard,
  QuestionnaireCardList,
} from '../../components/shared/QuestionnaireCard';
import {
  QuestionnaireTable,
  QuestionnaireTableCell,
  QuestionnaireTableHeaderCell,
} from '../../components/shared/QuestionnaireTable';
import RatingIcon from '../../components/shared/RatingIcon';
import { TranslationNamespace } from '../../constants/translationNamespaces';
import useIsBelowMediumViewport from '../../hooks/useIsBelowMediumViewport';
import { authorityIDByRegion, authorityIDToEffectiveDate } from './constants';

type RobloxProduct =
  | NonNullable<GetDetailedGuidelinesResponseV2['robloxProducts']>[number]
  | NonNullable<PreviewSubmissionsResponse['robloxProducts']>[number];
type IarcRating =
  | NonNullable<NonNullable<RobloxProduct['iarcProduct']>['ratingList']>[number]
  | NonNullable<
      NonNullable<
        NonNullable<PreviewSubmissionsResponse['robloxProducts']>[number]['iarcProduct']
      >['ratingList']
    >[number];

const getRatingKey = (product: RobloxProduct, rating: IarcRating) =>
  `${product.productId ?? ''}-${rating.ratingAuthorityID ?? ''}-${rating.ageRatingID ?? ''}`;

const getRatingLabel = (rating: IarcRating) =>
  `${rating.localizedDisplayText ?? '—'} (${rating.ratingAuthorityShortText ?? '—'})`;

const getInteractiveElementTexts = (rating: IarcRating) =>
  (rating.interactiveElementList ?? [])
    .map((el) => el.localizedDisplayText ?? el.interactiveElementText)
    .filter((text): text is string => Boolean(text));

const getIarcDescriptorTexts = (rating: IarcRating) =>
  rating.descriptorList?.map((d) => d.localizedDisplayText ?? d.descriptorText);

const getEffectiveDate = (rating: IarcRating) =>
  rating.ratingAuthorityID === undefined
    ? undefined
    : authorityIDToEffectiveDate[rating.ratingAuthorityID];

const renderRatingIcon = (rating: IarcRating) =>
  rating.ageRatingIconUrl && (
    <RatingIcon src={rating.ageRatingIconUrl} alt={rating.localizedDisplayText ?? ''} />
  );

interface IarcRatingsTableProps {
  ratings: Array<{ product: RobloxProduct; rating: IarcRating }>;
  robloxDescriptors: string[];
  enableProposedIarcQuestionnaire: boolean;
}

const IarcRatingsTable: FunctionComponent<IarcRatingsTableProps> = ({
  ratings,
  robloxDescriptors,
  enableProposedIarcQuestionnaire,
}) => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.DeveloperQuestionnaire);
  const { locale } = useLocalization();
  const isMobile = useIsBelowMediumViewport();
  const sortedRatings = [...ratings].sort(({ rating: first }, { rating: second }) => {
    const firstIsIarc = first.ratingAuthorityID === authorityIDByRegion.Generic;
    const secondIsIarc = second.ratingAuthorityID === authorityIDByRegion.Generic;
    if (firstIsIarc !== secondIsIarc) {
      return firstIsIarc ? 1 : -1;
    }

    return (first.localizedRegionText ?? '').localeCompare(
      second.localizedRegionText ?? '',
      locale ?? undefined,
    );
  });
  const effectiveDateFormat = new Intl.DateTimeFormat(locale ?? undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const getStatusLabel = (effectiveDate: Date | undefined) =>
    effectiveDate
      ? translate('Label.EffectiveDate', { date: effectiveDateFormat.format(effectiveDate) })
      : translate('Label.DatePending');

  if (isMobile) {
    // The table's row of dashes, so an empty list still reads as "no ratings".
    if (sortedRatings.length === 0) {
      return (
        <QuestionnaireCardList>
          <QuestionnaireCard title='—' />
        </QuestionnaireCardList>
      );
    }
    const robloxDescriptorsLabel = robloxDescriptors.join(', ') || '—';
    return (
      <QuestionnaireCardList>
        {sortedRatings.map(({ product, rating }) => {
          const effectiveDate = getEffectiveDate(rating);
          return (
            <QuestionnaireCard
              key={getRatingKey(product, rating)}
              title={rating.localizedRegionText ?? '—'}
              subtitle={getRatingLabel(rating)}
              leading={renderRatingIcon(rating)}
              sections={[
                {
                  label: translate('Label.InteractiveElements'),
                  content: getInteractiveElementTexts(rating).join(', ') || '—',
                },
                {
                  label: translate('Label.IARCDescriptors'),
                  content: getIarcDescriptorTexts(rating)?.join(', ') || '—',
                },
                { label: translate('Label.RobloxDescriptors'), content: robloxDescriptorsLabel },
                ...(enableProposedIarcQuestionnaire
                  ? [
                      {
                        label: translate('Label.Status'),
                        content: (
                          <span className='flex items-center gap-xsmall'>
                            <StatusIndicator
                              color={effectiveDate ? 'Success' : 'Neutral'}
                              size='Small'
                            />
                            <span>{getStatusLabel(effectiveDate)}</span>
                          </span>
                        ),
                      },
                    ]
                  : []),
              ]}
            />
          );
        })}
      </QuestionnaireCardList>
    );
  }

  return (
    <QuestionnaireTable>
      <TableHeader>
        <TableRow>
          <QuestionnaireTableHeaderCell>{translate('Title.Location')}</QuestionnaireTableHeaderCell>
          <QuestionnaireTableHeaderCell>{translate('Label.Rating')}</QuestionnaireTableHeaderCell>
          <QuestionnaireTableHeaderCell>
            {translate('Label.InteractiveElements')}
          </QuestionnaireTableHeaderCell>
          <QuestionnaireTableHeaderCell>
            {translate('Label.IARCDescriptors')}
          </QuestionnaireTableHeaderCell>
          <QuestionnaireTableHeaderCell>
            {translate('Label.RobloxDescriptors')}
          </QuestionnaireTableHeaderCell>
          {enableProposedIarcQuestionnaire && (
            <QuestionnaireTableHeaderCell>{translate('Label.Status')}</QuestionnaireTableHeaderCell>
          )}
        </TableRow>
      </TableHeader>
      <TableBody>
        {sortedRatings.length > 0 ? (
          sortedRatings.map(({ product, rating }) => (
            <TableRow key={getRatingKey(product, rating)}>
              <QuestionnaireTableCell>
                <span className='text-body-medium'>{rating.localizedRegionText ?? '—'}</span>
              </QuestionnaireTableCell>
              <QuestionnaireTableCell>
                <div className='flex wrap items-center gap-small'>
                  {renderRatingIcon(rating)}
                  <span className='text-body-medium'>{getRatingLabel(rating)}</span>
                </div>
              </QuestionnaireTableCell>
              <QuestionnaireTableCell>
                <div className='flex flex-col'>
                  {getInteractiveElementTexts(rating).map((text) => (
                    <span key={text} className='text-body-medium'>
                      {text}
                    </span>
                  ))}
                  {!rating.interactiveElementList?.length && (
                    <span className='text-body-medium'>—</span>
                  )}
                </div>
              </QuestionnaireTableCell>
              <QuestionnaireTableCell>
                <span className='text-body-medium'>
                  {getIarcDescriptorTexts(rating)?.join(', ') ?? '—'}
                </span>
              </QuestionnaireTableCell>
              <QuestionnaireTableCell>
                <div className='flex flex-col'>
                  {robloxDescriptors.map((name) => (
                    <span key={name} className='text-body-medium'>
                      {name}
                    </span>
                  ))}
                  {robloxDescriptors.length === 0 && <span className='text-body-medium'>—</span>}
                </div>
              </QuestionnaireTableCell>
              {enableProposedIarcQuestionnaire && (
                <QuestionnaireTableCell>
                  <span className='text-body-medium'>
                    {getStatusLabel(getEffectiveDate(rating))}
                  </span>
                </QuestionnaireTableCell>
              )}
            </TableRow>
          ))
        ) : (
          <TableRow>
            {Array.from({ length: enableProposedIarcQuestionnaire ? 6 : 5 }, (_, index) => (
              <QuestionnaireTableCell key={index}>
                <span className='text-body-medium'>—</span>
              </QuestionnaireTableCell>
            ))}
          </TableRow>
        )}
      </TableBody>
    </QuestionnaireTable>
  );
};

export default IarcRatingsTable;
