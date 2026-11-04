import type { FunctionComponent } from 'react';
import React from 'react';
import { TableBody, TableHeader, TableRow } from '@rbx/foundation-ui';
import { useLocalization, useTranslationWithNamespace } from '@rbx/intl';
import type { GetDetailedGuidelinesResponseV2 } from '../../clients/experienceGuidelinesService';
import type { PreviewSubmissionsResponse } from '../../clients/experienceQuestionnaire';
import {
  QuestionnaireTable,
  QuestionnaireTableCell,
  QuestionnaireTableHeaderCell,
} from '../../components/shared/QuestionnaireTable';
import { TranslationNamespace } from '../../constants/translationNamespaces';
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
            <TableRow
              key={`${product.productId ?? ''}-${rating.ratingAuthorityID ?? ''}-${rating.ageRatingID ?? ''}`}>
              <QuestionnaireTableCell>
                <span className='text-body-medium'>{rating.localizedRegionText ?? '—'}</span>
              </QuestionnaireTableCell>
              <QuestionnaireTableCell>
                <div className='flex wrap items-center gap-small'>
                  {rating.ageRatingIconUrl && (
                    <img
                      src={rating.ageRatingIconUrl}
                      alt={rating.localizedDisplayText ?? ''}
                      className='height-[32px] width-[32px] radius-small'
                    />
                  )}
                  <span className='text-body-medium'>
                    {`${rating.localizedDisplayText ?? '—'} (${rating.ratingAuthorityShortText ?? '—'})`}
                  </span>
                </div>
              </QuestionnaireTableCell>
              <QuestionnaireTableCell>
                <div className='flex flex-col'>
                  {(rating.interactiveElementList ?? [])
                    .map((el) => el.localizedDisplayText ?? el.interactiveElementText)
                    .filter(Boolean)
                    .map((text) => (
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
                  {rating.descriptorList
                    ?.map((d) => d.localizedDisplayText ?? d.descriptorText)
                    .join(', ') ?? '—'}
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
                    {rating.ratingAuthorityID !== undefined &&
                    authorityIDToEffectiveDate[rating.ratingAuthorityID]
                      ? translate('Label.EffectiveDate', {
                          date: new Intl.DateTimeFormat(locale ?? undefined, {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                            timeZone: 'UTC',
                          }).format(authorityIDToEffectiveDate[rating.ratingAuthorityID]),
                        })
                      : translate('Label.DatePending')}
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
