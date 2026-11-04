import type { FunctionComponent } from 'react';
import React from 'react';
import { V2Beta1ModerationStatus } from '@rbx/client-experience-guidelines-service/v1';
import {
  Accordion,
  AccordionItem,
  AccordionItemContent,
  AccordionItemTrigger,
  Alert,
  Badge,
  TableBody,
  TableHeader,
  TableRow,
} from '@rbx/foundation-ui';
import { useLocalization, useTranslation } from '@rbx/intl';
import type { GetDetailedGuidelinesResponseV2 } from '../../clients/experienceGuidelinesService';
import type { PreviewSubmissionsResponse } from '../../clients/experienceQuestionnaire';
import ContextBanner from '../../components/ContextBanner';
import Link from '../../components/shared/Link';
import PageLoading from '../../components/shared/PageLoading';
import {
  QuestionnaireTable,
  QuestionnaireTableCell,
  QuestionnaireTableHeaderCell,
} from '../../components/shared/QuestionnaireTable';
import { CONTENT_UNRATED } from '../../constants/links';
import {
  ACCORDION_DIVIDER_CLASS_NAME,
  ACCORDION_TRIGGER_CLASS_NAME,
} from '../../constants/questionnaireConstants';
import { TranslationNamespace } from '../../constants/translationNamespaces';
import AvailabilityByLocationTable, {
  type AvailabilityByLocationTableRow,
} from './AvailabilityByLocationTable';
import { authorityIDToEffectiveDate } from './constants';
import IarcSummaryTable from './IarcSummaryTable';

export type BadgeStatus = 'NotStarted' | 'Assigned' | 'Pending' | 'Rejected';

export interface RatingsContentProps {
  ratingsStatus: BadgeStatus;
  enableProposedIarcQuestionnaire?: boolean;
  hasProposedSubmission?: boolean;
  isDetailedGuidelinesLoading?: boolean;
  isProposedPreviewLoading?: boolean;
  detailedGuidelines?: GetDetailedGuidelinesResponseV2;
  proposedPreview?: PreviewSubmissionsResponse;
  isOverEighteenQuestionnaire: boolean;
}

// New translation keys required (register in TranslationHub before launch):
// | Namespace                 | Key                          | English String                                                                                                                                                                                                          |
// | DeveloperQuestionnaire    | Description.U18NoRatings     | "Until a moderator is able to review your game, it will be available to 16+ users in regions where IARC ratings are available. Consider inviting someone 18 or older to take your game's questionnaire sooner."         |
// | DeveloperQuestionnaire    | Description.U18PendingRatings| "You have pending ratings that will automatically update the table below when they're assigned. Consider inviting someone 18 or older to take your game's questionnaire to receive your ratings sooner."                 |
// | DeveloperQuestionnaire    | Action.InviteCollaborator    | "Invite collaborator"                                                                                                                                                                                                   |

const getBadgeVariant = (status: BadgeStatus): 'Alert' | 'Success' | 'Warning' | 'Neutral' => {
  switch (status) {
    case 'Assigned':
      return 'Success';
    case 'Pending':
      return 'Neutral';
    case 'Rejected':
      return 'Alert';
    case 'NotStarted':
      return 'Neutral';
    default:
      return 'Neutral';
  }
};

const RatingsContent: FunctionComponent<RatingsContentProps> = ({
  ratingsStatus,
  enableProposedIarcQuestionnaire = false,
  hasProposedSubmission = false,
  isDetailedGuidelinesLoading = false,
  isProposedPreviewLoading = false,
  detailedGuidelines,
  proposedPreview,
  isOverEighteenQuestionnaire,
}) => {
  const { translate, translateHTML, translateWithNamespace } = useTranslation();
  const { locale } = useLocalization();

  if (isDetailedGuidelinesLoading || isProposedPreviewLoading) {
    return <PageLoading />;
  }

  const detailedDescriptorUsages =
    detailedGuidelines?.ageRecommendationDetails?.experienceDescriptorUsages?.items ?? [];
  const ageRecommendation =
    detailedGuidelines?.ageRecommendationDetails?.ageRecommendationSummary?.ageRecommendation;
  const contentMaturity = ageRecommendation?.contentMaturity;
  const isUnrated = !contentMaturity || contentMaturity === CONTENT_UNRATED;
  const contentMaturityLabel = isUnrated ? '—' : (ageRecommendation?.displayName ?? '—');
  const robloxMaturityStatus: BadgeStatus =
    detailedGuidelines?.moderation?.moderationStatus === V2Beta1ModerationStatus.Rejected
      ? 'Rejected'
      : isUnrated
        ? 'NotStarted'
        : 'Assigned';
  const descriptorUsages = proposedPreview?.ageRecommendationDetails?.descriptorUsages ?? [];
  const robloxProducts = proposedPreview
    ? (proposedPreview.robloxProducts ?? [])
    : (detailedGuidelines?.robloxProducts ?? []);

  const robloxDescriptors = proposedPreview
    ? descriptorUsages
        .map((usage) => usage.descriptor?.displayName)
        .filter((name): name is string => Boolean(name))
    : detailedDescriptorUsages
        .map((usage) => usage.descriptorDisplayName)
        .filter((name): name is string => Boolean(name));
  const sortedRatingEntries = robloxProducts
    .flatMap((product) =>
      (product.iarcProduct?.ratingList ?? []).map((rating) => ({
        product,
        rating,
      })),
    )
    .sort((a, b) =>
      (a.rating.ratingAuthorityShortText ?? '').localeCompare(
        b.rating.ratingAuthorityShortText ?? '',
      ),
    );

  // UCS-2672: publishStatusListData can stay 'assigned' after a game loses its IARC rating.
  // Only show 'Assigned' when there are actual rating entries; preserve Pending/Rejected from parent.
  const iarcBadgeStatus: BadgeStatus =
    sortedRatingEntries.length > 0
      ? 'Assigned'
      : ratingsStatus === 'Assigned'
        ? 'NotStarted'
        : ratingsStatus;

  // UCS-2673: nonCompliantRegionStatus is derived from IARC publish status, which is empty for
  // games that only have a Roblox maturity label. Use actual restrictedCountries data instead.
  const restrictedCountryRows: AvailabilityByLocationTableRow[] = proposedPreview
    ? (proposedPreview.restrictedCountries ?? []).map((country) => ({
        countryCode: country.countryCode,
        countryName: country.displayCountryName ?? '',
        descriptors: country.displayDescriptorName ?? '',
        ageRange: country.displayAgeRangeName ?? '',
      }))
    : (detailedGuidelines?.restrictedCountries ?? []).map((country) => ({
        countryCode: country.countryCode,
        countryName: country.countryDisplayName ?? '',
        descriptors:
          country.experienceDescriptorUsages
            ?.map((descriptor) => descriptor.descriptorDisplayName)
            .filter(Boolean)
            .join(', ') ?? '',
        ageRange:
          country.experienceDescriptorUsages
            ?.map((descriptor) => descriptor.ageRangeDisplayName)
            .filter(Boolean)
            .join(', ') ?? '',
      }));
  const detailedRestrictedCountries = detailedGuidelines?.restrictedCountries ?? [];
  const restrictionsBadgeStatus: BadgeStatus =
    detailedRestrictedCountries.length > 0 ? 'Assigned' : ratingsStatus;
  const isU18 = !isOverEighteenQuestionnaire;

  return (
    <div className='flex flex-col gap-medium'>
      {isU18 && sortedRatingEntries.length === 0 && (
        <ContextBanner
          description={translateWithNamespace(
            TranslationNamespace.DeveloperQuestionnaire,
            'Description.U18NoRatings',
          )}
        />
      )}
      <Accordion size='Large' isContained className='gap-medium'>
        {enableProposedIarcQuestionnaire ? (
          <AccordionItem className={ACCORDION_DIVIDER_CLASS_NAME}>
            <AccordionItemTrigger className={ACCORDION_TRIGGER_CLASS_NAME}>
              <span className='flex items-center justify-between gap-medium width-full'>
                <span className='text-heading-small content-emphasis'>
                  {translate('Title.Summary')}
                </span>
              </span>
            </AccordionItemTrigger>
            <AccordionItemContent className='padding-x-medium'>
              <div className='flex flex-col gap-medium'>
                <IarcSummaryTable
                  detailedGuidelines={detailedGuidelines}
                  proposedPreview={proposedPreview}
                />
              </div>
            </AccordionItemContent>
          </AccordionItem>
        ) : (
          <AccordionItem className={ACCORDION_DIVIDER_CLASS_NAME}>
            <AccordionItemTrigger className={ACCORDION_TRIGGER_CLASS_NAME}>
              <span className='flex items-center justify-between gap-medium width-full'>
                <span className='text-heading-small content-emphasis'>
                  {translate('Title.RobloxMaturityLabelV2')}
                </span>
                <Badge
                  label={translate(`Label.${robloxMaturityStatus}`)}
                  variant={getBadgeVariant(robloxMaturityStatus)}
                />
              </span>
            </AccordionItemTrigger>
            <AccordionItemContent className='padding-x-medium'>
              <div className='flex flex-col gap-medium'>
                <QuestionnaireTable>
                  <TableHeader>
                    <TableRow>
                      <QuestionnaireTableHeaderCell>
                        {translate('Label.Rating')}
                      </QuestionnaireTableHeaderCell>
                      <QuestionnaireTableHeaderCell>
                        {translate('TableHead.Descriptors')}
                      </QuestionnaireTableHeaderCell>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <TableRow>
                      <QuestionnaireTableCell>
                        <span className='text-body-medium'>{contentMaturityLabel || '—'}</span>
                      </QuestionnaireTableCell>
                      <QuestionnaireTableCell>
                        <div className='flex flex-col'>
                          {detailedDescriptorUsages
                            .map((usage) => usage.experienceDescriptor?.displayName)
                            .filter(Boolean)
                            .map((name) => (
                              <span key={name} className='text-body-medium'>
                                {name}
                              </span>
                            ))}
                          {detailedDescriptorUsages.length === 0 && (
                            <span className='text-body-medium'>—</span>
                          )}
                        </div>
                      </QuestionnaireTableCell>
                    </TableRow>
                  </TableBody>
                </QuestionnaireTable>
              </div>
            </AccordionItemContent>
          </AccordionItem>
        )}
        <AccordionItem className={ACCORDION_DIVIDER_CLASS_NAME}>
          <AccordionItemTrigger className={ACCORDION_TRIGGER_CLASS_NAME}>
            <span className='flex items-center justify-between gap-medium width-full'>
              <span className='text-heading-small content-emphasis'>
                {translate('Title.MoreContentRatings')}
              </span>
              {!hasProposedSubmission && (
                <Badge
                  label={translate(`Label.${iarcBadgeStatus}`)}
                  variant={getBadgeVariant(iarcBadgeStatus)}
                />
              )}
            </span>
          </AccordionItemTrigger>
          <AccordionItemContent className='padding-x-medium'>
            <div className='flex flex-col gap-medium'>
              <span className='text-body-medium content-default'>
                {translate('Description.MoreContentRatings')}
              </span>
              {ratingsStatus === 'Pending' &&
                (isU18 ? (
                  <ContextBanner
                    description={translateWithNamespace(
                      TranslationNamespace.DeveloperQuestionnaire,
                      'Description.U18PendingRatings',
                    )}
                  />
                ) : (
                  <Alert severity='Info' variant='Feedback' hasCloseAffordance={false}>
                    {translate('Description.PendingRatingsAutoUpdate')}
                  </Alert>
                ))}
              <QuestionnaireTable>
                <TableHeader>
                  <TableRow>
                    <QuestionnaireTableHeaderCell>
                      {translate('Title.Location')}
                    </QuestionnaireTableHeaderCell>
                    <QuestionnaireTableHeaderCell>
                      {translate('Label.Rating')}
                    </QuestionnaireTableHeaderCell>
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
                      <QuestionnaireTableHeaderCell>
                        {translate('Label.Status')}
                      </QuestionnaireTableHeaderCell>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedRatingEntries.length > 0 ? (
                    sortedRatingEntries.map(({ product, rating }) => (
                      <TableRow
                        key={`${product.productId ?? ''}-${rating.ratingAuthorityID ?? ''}-${rating.ageRatingID ?? ''}`}>
                        <QuestionnaireTableCell>
                          <span className='text-body-medium'>
                            {rating.localizedRegionText ?? '—'}
                          </span>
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
                            {robloxDescriptors.length === 0 && (
                              <span className='text-body-medium'>—</span>
                            )}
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
                      <QuestionnaireTableCell>
                        <span className='text-body-medium'>—</span>
                      </QuestionnaireTableCell>
                      <QuestionnaireTableCell>
                        <span className='text-body-medium'>—</span>
                      </QuestionnaireTableCell>
                      <QuestionnaireTableCell>
                        <span className='text-body-medium'>—</span>
                      </QuestionnaireTableCell>
                      <QuestionnaireTableCell>
                        <span className='text-body-medium'>—</span>
                      </QuestionnaireTableCell>
                      <QuestionnaireTableCell>
                        <span className='text-body-medium'>—</span>
                      </QuestionnaireTableCell>
                      {enableProposedIarcQuestionnaire && (
                        <QuestionnaireTableCell>
                          <span className='text-body-medium'>—</span>
                        </QuestionnaireTableCell>
                      )}
                    </TableRow>
                  )}
                </TableBody>
              </QuestionnaireTable>
            </div>
          </AccordionItemContent>
        </AccordionItem>
        {enableProposedIarcQuestionnaire ? (
          restrictedCountryRows.length > 0 && (
            <AccordionItem className={ACCORDION_DIVIDER_CLASS_NAME}>
              <AccordionItemTrigger className={ACCORDION_TRIGGER_CLASS_NAME}>
                <span className='flex items-center justify-between gap-medium width-full'>
                  <span className='text-heading-small content-emphasis'>
                    {translate('Title.AvailabilityByLocation')}
                  </span>
                </span>
              </AccordionItemTrigger>
              <AccordionItemContent className='padding-x-medium'>
                <div className='flex flex-col gap-medium'>
                  <span className='text-body-medium content-default'>
                    {translateHTML('Description.NonCompliantRegions', [
                      {
                        opening: 'policyApisLinkStart',
                        closing: 'policyApisLinkEnd',
                        content(chunks) {
                          return (
                            <Link
                              href='https://create.roblox.com/docs/reference/engine/classes/PolicyService'
                              target='_blank'>
                              {chunks}
                            </Link>
                          );
                        },
                      },
                    ])}
                  </span>
                  <AvailabilityByLocationTable countries={restrictedCountryRows} />
                </div>
              </AccordionItemContent>
            </AccordionItem>
          )
        ) : (
          <AccordionItem className={ACCORDION_DIVIDER_CLASS_NAME}>
            <AccordionItemTrigger className={ACCORDION_TRIGGER_CLASS_NAME}>
              <span className='flex items-center justify-between gap-medium width-full'>
                <span className='text-heading-small content-emphasis'>
                  {translate('Title.NonCompliantRegions')}
                </span>
                <Badge
                  label={translate(`Label.${restrictionsBadgeStatus}`)}
                  variant={getBadgeVariant(restrictionsBadgeStatus)}
                />
              </span>
            </AccordionItemTrigger>
            <AccordionItemContent className='padding-x-medium'>
              <div className='flex flex-col gap-medium'>
                <span className='text-body-medium content-default'>
                  {translateHTML('Description.NonCompliantRegions', [
                    {
                      opening: 'policyApisLinkStart',
                      closing: 'policyApisLinkEnd',
                      content(chunks) {
                        return (
                          <Link
                            href='https://create.roblox.com/docs/reference/engine/classes/PolicyService'
                            target='_blank'>
                            {chunks}
                          </Link>
                        );
                      },
                    },
                  ])}
                </span>
                <QuestionnaireTable>
                  <TableHeader>
                    <TableRow>
                      <QuestionnaireTableHeaderCell>
                        {translate('Title.Location')}
                      </QuestionnaireTableHeaderCell>
                      <QuestionnaireTableHeaderCell>
                        {translate('TableHead.Descriptors')}
                      </QuestionnaireTableHeaderCell>
                      <QuestionnaireTableHeaderCell>
                        {translate('Title.GuidelinesAgeRestriction')}
                      </QuestionnaireTableHeaderCell>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {detailedRestrictedCountries.length > 0 ? (
                      detailedRestrictedCountries.map((country, index) => (
                        <TableRow key={country.countryCode ?? index}>
                          <QuestionnaireTableCell>
                            <span className='text-body-medium'>
                              {country.countryDisplayName ?? '—'}
                            </span>
                          </QuestionnaireTableCell>
                          <QuestionnaireTableCell>
                            <span className='text-body-medium'>
                              {country.experienceDescriptorUsages
                                ?.map((descriptor) => descriptor.descriptorDisplayName)
                                .filter(Boolean)
                                .join(', ') ?? '—'}
                            </span>
                          </QuestionnaireTableCell>
                          <QuestionnaireTableCell>
                            <span className='text-body-medium'>
                              {country.experienceDescriptorUsages
                                ?.map((descriptor) => descriptor.ageRangeDisplayName)
                                .filter(Boolean)
                                .join(', ') ?? '—'}
                            </span>
                          </QuestionnaireTableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <QuestionnaireTableCell>
                          <span className='text-body-medium'>—</span>
                        </QuestionnaireTableCell>
                        <QuestionnaireTableCell>
                          <span className='text-body-medium'>—</span>
                        </QuestionnaireTableCell>
                        <QuestionnaireTableCell>
                          <span className='text-body-medium'>—</span>
                        </QuestionnaireTableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </QuestionnaireTable>
              </div>
            </AccordionItemContent>
          </AccordionItem>
        )}
      </Accordion>
    </div>
  );
};

export default RatingsContent;
