import type { FunctionComponent } from 'react';
import React from 'react';
import { TableBody, TableHeader, TableRow } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import type { PreviewSubmissionsResponse } from '../../../clients/experienceQuestionnaire';
import {
  QuestionnaireCard,
  QuestionnaireCardList,
} from '../../../components/shared/QuestionnaireCard';
import {
  QUESTIONNAIRE_TABLE_TEXT_CLASS_NAME,
  QuestionnaireTable,
  QuestionnaireTableCell,
  QuestionnaireTableHeaderCell,
} from '../../../components/shared/QuestionnaireTable';
import RatingIcon from '../../../components/shared/RatingIcon';
import useIsBelowMediumViewport from '../../../hooks/useIsBelowMediumViewport';
import type { PreviewPolicy, PreviewRatingEntry } from './questionnairePreviewData';
import {
  generatePreviewVersions,
  getPreviewRobloxDescriptorNames,
} from './questionnairePreviewData';

const EMPTY_CELL = '—';

interface PreviewTableProps {
  /** Forwarded to `QuestionnaireTable`; the embedded preview sets it on tables of 3+ columns. */
  hasFixedWidthColumns?: boolean;
  /** Shows one card per row at phone widths. Studio's embedded preview keeps its tables. */
  hasPhoneCards?: boolean;
}

/** Stands in for a table's row of dashes when it has no rows. */
const EmptyCardList: FunctionComponent = () => (
  <QuestionnaireCardList>
    <QuestionnaireCard title={EMPTY_CELL} />
  </QuestionnaireCardList>
);

const EmptyRow: FunctionComponent<{ columnCount: number }> = ({ columnCount }) => (
  <TableRow>
    {Array.from({ length: columnCount }, (_, index) => (
      <QuestionnaireTableCell key={index}>
        <span className={QUESTIONNAIRE_TABLE_TEXT_CLASS_NAME}>{EMPTY_CELL}</span>
      </QuestionnaireTableCell>
    ))}
  </TableRow>
);

export const PreviewMaturityRatingTable: FunctionComponent<
  Pick<PreviewTableProps, 'hasPhoneCards'> & { preview: PreviewSubmissionsResponse | undefined }
> = ({ preview, hasPhoneCards = false }) => {
  const { translate } = useTranslation();
  const isMobile = useIsBelowMediumViewport();
  const ratingLabel =
    preview?.ageRecommendationDetails?.summary?.ageRecommendation?.displayName ?? '';
  const descriptorNames = getPreviewRobloxDescriptorNames(preview);
  // The dash marks no usages at all, as the content-rating page always has.
  const hasDescriptorUsages = !!preview?.ageRecommendationDetails?.descriptorUsages?.length;
  if (hasPhoneCards && isMobile) {
    return (
      <QuestionnaireCardList>
        <QuestionnaireCard
          title={ratingLabel || EMPTY_CELL}
          sections={[
            {
              label: translate('TableHead.Descriptors'),
              content: hasDescriptorUsages ? descriptorNames.join(', ') : EMPTY_CELL,
            },
          ]}
        />
      </QuestionnaireCardList>
    );
  }
  return (
    <QuestionnaireTable>
      <TableHeader>
        <TableRow>
          <QuestionnaireTableHeaderCell>{translate('Label.Rating')}</QuestionnaireTableHeaderCell>
          <QuestionnaireTableHeaderCell>
            {translate('TableHead.Descriptors')}
          </QuestionnaireTableHeaderCell>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <QuestionnaireTableCell>
            <span className={QUESTIONNAIRE_TABLE_TEXT_CLASS_NAME}>{ratingLabel || EMPTY_CELL}</span>
          </QuestionnaireTableCell>
          <QuestionnaireTableCell>
            <div className='flex flex-col'>
              {descriptorNames.map((name) => (
                <span key={name} className={QUESTIONNAIRE_TABLE_TEXT_CLASS_NAME}>
                  {name}
                </span>
              ))}
              {!hasDescriptorUsages && (
                <span className={QUESTIONNAIRE_TABLE_TEXT_CLASS_NAME}>{EMPTY_CELL}</span>
              )}
            </div>
          </QuestionnaireTableCell>
        </TableRow>
      </TableBody>
    </QuestionnaireTable>
  );
};

export const PreviewIarcRatingsTable: FunctionComponent<
  PreviewTableProps & { ratings: PreviewRatingEntry[] }
> = ({ ratings, hasFixedWidthColumns, hasPhoneCards = false }) => {
  const { translate } = useTranslation();
  const isMobile = useIsBelowMediumViewport();
  if (hasPhoneCards && isMobile) {
    if (ratings.length === 0) {
      return <EmptyCardList />;
    }
    return (
      <QuestionnaireCardList>
        {ratings.map((rating) => (
          <QuestionnaireCard
            key={`${rating.systemName}-${rating.ratingCode}`}
            title={rating.regionName || rating.systemName || EMPTY_CELL}
            subtitle={`${rating.ratingLabel || EMPTY_CELL} (${rating.systemName || EMPTY_CELL})`}
            leading={
              rating.ageRatingIconUrl && (
                <RatingIcon src={rating.ageRatingIconUrl} alt={rating.ratingCode} />
              )
            }
            sections={[
              {
                label: translate('Label.InteractiveElements'),
                content: rating.interactiveElements || EMPTY_CELL,
              },
              {
                label: translate('Label.IARCDescriptors'),
                content: rating.iarcDescriptors || EMPTY_CELL,
              },
              {
                label: translate('Label.RobloxDescriptors'),
                content: rating.robloxDescriptors.join(', ') || EMPTY_CELL,
              },
            ]}
          />
        ))}
      </QuestionnaireCardList>
    );
  }
  return (
    <QuestionnaireTable hasFixedWidthColumns={hasFixedWidthColumns}>
      <TableHeader>
        <TableRow>
          <QuestionnaireTableHeaderCell>
            {translate('Label.RatingSystem')}
          </QuestionnaireTableHeaderCell>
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
        </TableRow>
      </TableHeader>
      <TableBody>
        {ratings.length > 0 ? (
          ratings.map((rating) => (
            <TableRow key={`${rating.systemName}-${rating.ratingCode}`}>
              <QuestionnaireTableCell>
                <div className='flex flex-col gap-xsmall'>
                  <span className={QUESTIONNAIRE_TABLE_TEXT_CLASS_NAME}>{rating.systemName}</span>
                  {rating.regionName && (
                    <span className='text-body-small content-muted'>{rating.regionName}</span>
                  )}
                </div>
              </QuestionnaireTableCell>
              <QuestionnaireTableCell>
                <div className='flex wrap items-center gap-small'>
                  {rating.ageRatingIconUrl && (
                    <img
                      src={rating.ageRatingIconUrl}
                      alt={rating.ratingCode}
                      className='height-[32px] width-[32px] radius-small'
                    />
                  )}
                  <span className={QUESTIONNAIRE_TABLE_TEXT_CLASS_NAME}>{rating.ratingLabel}</span>
                </div>
              </QuestionnaireTableCell>
              <QuestionnaireTableCell>
                <span className={QUESTIONNAIRE_TABLE_TEXT_CLASS_NAME}>
                  {rating.interactiveElements}
                </span>
              </QuestionnaireTableCell>
              <QuestionnaireTableCell>
                <span className={QUESTIONNAIRE_TABLE_TEXT_CLASS_NAME}>
                  {rating.iarcDescriptors}
                </span>
              </QuestionnaireTableCell>
              <QuestionnaireTableCell>
                <div className='flex flex-col'>
                  {rating.robloxDescriptors.map((name) => (
                    <span key={name} className={QUESTIONNAIRE_TABLE_TEXT_CLASS_NAME}>
                      {name}
                    </span>
                  ))}
                  {rating.robloxDescriptors.length === 0 && (
                    <span className={QUESTIONNAIRE_TABLE_TEXT_CLASS_NAME}>{EMPTY_CELL}</span>
                  )}
                </div>
              </QuestionnaireTableCell>
            </TableRow>
          ))
        ) : (
          <EmptyRow columnCount={5} />
        )}
      </TableBody>
    </QuestionnaireTable>
  );
};

export const PreviewRegionalLimitationsTable: FunctionComponent<
  PreviewTableProps & {
    restrictedCountries: NonNullable<PreviewSubmissionsResponse['restrictedCountries']>;
  }
> = ({ restrictedCountries, hasFixedWidthColumns, hasPhoneCards = false }) => {
  const { translate } = useTranslation();
  const isMobile = useIsBelowMediumViewport();
  if (hasPhoneCards && isMobile) {
    if (restrictedCountries.length === 0) {
      return <EmptyCardList />;
    }
    return (
      <QuestionnaireCardList>
        {restrictedCountries.map((country, index) => (
          <QuestionnaireCard
            key={country.countryCode ?? index}
            title={country.displayCountryName ?? EMPTY_CELL}
            sections={[
              {
                label: translate('TableHead.Descriptors'),
                content: country.displayDescriptorName ?? EMPTY_CELL,
              },
              {
                label: translate('Title.GuidelinesAgeRestriction'),
                content: country.displayAgeRangeName ?? EMPTY_CELL,
              },
            ]}
          />
        ))}
      </QuestionnaireCardList>
    );
  }
  return (
    <QuestionnaireTable hasFixedWidthColumns={hasFixedWidthColumns}>
      <TableHeader>
        <TableRow>
          <QuestionnaireTableHeaderCell>{translate('Title.Location')}</QuestionnaireTableHeaderCell>
          <QuestionnaireTableHeaderCell>
            {translate('TableHead.Descriptors')}
          </QuestionnaireTableHeaderCell>
          <QuestionnaireTableHeaderCell>
            {translate('Title.GuidelinesAgeRestriction')}
          </QuestionnaireTableHeaderCell>
        </TableRow>
      </TableHeader>
      <TableBody>
        {restrictedCountries.length > 0 ? (
          restrictedCountries.map((country, index) => (
            <TableRow key={country.countryCode ?? index}>
              <QuestionnaireTableCell>
                <span className={QUESTIONNAIRE_TABLE_TEXT_CLASS_NAME}>
                  {country.displayCountryName ?? EMPTY_CELL}
                </span>
              </QuestionnaireTableCell>
              <QuestionnaireTableCell>
                <span className={QUESTIONNAIRE_TABLE_TEXT_CLASS_NAME}>
                  {country.displayDescriptorName ?? EMPTY_CELL}
                </span>
              </QuestionnaireTableCell>
              <QuestionnaireTableCell>
                <span className={QUESTIONNAIRE_TABLE_TEXT_CLASS_NAME}>
                  {country.displayAgeRangeName ?? EMPTY_CELL}
                </span>
              </QuestionnaireTableCell>
            </TableRow>
          ))
        ) : (
          <EmptyRow columnCount={3} />
        )}
      </TableBody>
    </QuestionnaireTable>
  );
};

export const PreviewVersionsTable: FunctionComponent<
  PreviewTableProps & { policies: PreviewPolicy[] }
> = ({ policies, hasFixedWidthColumns }) => {
  const { translate } = useTranslation();
  const versions = generatePreviewVersions(policies);
  return (
    <QuestionnaireTable hasFixedWidthColumns={hasFixedWidthColumns}>
      <TableHeader>
        <TableRow>
          <QuestionnaireTableHeaderCell>
            {translate('Label.QuestionnaireVersionColumn')}
          </QuestionnaireTableHeaderCell>
          {policies.map((policy) => (
            <QuestionnaireTableHeaderCell key={policy.id}>
              {policy.label}
            </QuestionnaireTableHeaderCell>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {versions.map((version, index) => {
          const versionKey = `version-${index}-${policies
            .map((p) => (version[p.id] ? '1' : '0'))
            .join('')}`;
          return (
            <TableRow key={versionKey}>
              <QuestionnaireTableCell>
                <span className={QUESTIONNAIRE_TABLE_TEXT_CLASS_NAME}>{index + 1}</span>
              </QuestionnaireTableCell>
              {policies.map((policy) => (
                <QuestionnaireTableCell key={policy.id}>
                  <span className={QUESTIONNAIRE_TABLE_TEXT_CLASS_NAME}>
                    {version[policy.id] ? translate('Label.On') : translate('Label.Off')}
                  </span>
                </QuestionnaireTableCell>
              ))}
            </TableRow>
          );
        })}
      </TableBody>
    </QuestionnaireTable>
  );
};
