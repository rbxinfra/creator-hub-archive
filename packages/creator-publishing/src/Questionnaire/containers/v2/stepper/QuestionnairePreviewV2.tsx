import type { CSSProperties, FunctionComponent, ReactNode } from 'react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Accordion,
  AccordionItem,
  AccordionItemContent,
  AccordionItemTrigger,
  Alert,
  Button,
  TableBody,
  TableHeader,
  TableRow,
} from '@rbx/foundation-ui';
import { withTranslation, useLocalization, useTranslation } from '@rbx/intl';
import type { PreviewSubmissionsResponse } from '../../../clients/experienceQuestionnaire';
import ContextBanner from '../../../components/ContextBanner';
import FailureView from '../../../components/shared/FailureView';
import Link from '../../../components/shared/Link';
import PageLoading from '../../../components/shared/PageLoading';
import {
  QuestionnaireTable,
  QuestionnaireTableCell,
  QuestionnaireTableHeaderCell,
} from '../../../components/shared/QuestionnaireTable';
import {
  ACCORDION_DIVIDER_CLASS_NAME,
  ACCORDION_TRIGGER_CLASS_NAME,
  POLICY_API_LINKS,
} from '../../../constants/questionnaireConstants';
import { TranslationNamespace } from '../../../constants/translationNamespaces';
import useQuestionnaireToast from '../../../hooks/useQuestionnaireToast';
import { usePublishQuestionnaires, usePreviewMultiQuestionnaireV2 } from '../../../utils/queries';
import {
  fetchQuestionnairePublishStatusIds,
  waitForQuestionnairePublishStatus,
} from '../../../utils/questionnairePublishStatus';
import type { TQuestionnaireStepperLayout } from './questionnaireStepperLayout';
import StepActionBarPortal from './StepActionBarPortal';
import StepLoadFallback from './StepLoadFallback';

interface QuestionnairePreviewV2Props {
  universeId: number;
  mainQuestionnaireId: string;
  additionalQuestionnaireId: string;
  /** Called after a successful publish; the publish button stays loading until it settles. */
  onPublish: () => void | Promise<void>;
  onBack: () => void;
  onCancel: () => void;
  actionBarContainer?: HTMLElement | null;
  isOverEighteenQuestionnaire: boolean;
  /** `Embedded` waits for the submission to register before `onPublish` and locks exits meanwhile. */
  layout?: TQuestionnaireStepperLayout;
  /** Reports whether publishing is in flight. */
  onBusyChange?: (isBusy: boolean) => void;
  /** Called when the preview, not its loading or failure view, shows. */
  onContentShown?: () => void;
}

interface RatingEntry {
  systemName: string;
  systemLabel: string;
  regionName: string;
  ratingCode: string;
  ratingLabel: string;
  ageRatingIconUrl: string;
  interactiveElements: string;
  iarcDescriptors: string;
  robloxDescriptors: string[];
}

enum PreviewPage {
  VersionsTable,
  MaturityLabelsAndRatings,
}

const gridContentStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr)',
  gap: 'var(--gap-large)',
};

const generateVersions = (policyList: { id: string; label: string }[]) => {
  const numPolicies = policyList.length;
  const numVersions = 2 ** numPolicies;
  const versions: Record<string, boolean>[] = [];

  for (let i = 0; i < numVersions; i += 1) {
    const version: Record<string, boolean> = {};
    policyList.forEach((policy, index) => {
      const bit = Math.floor(i / 2 ** index) % 2;
      version[policy.id] = bit === 1;
    });
    versions.push(version);
  }

  return versions;
};

const formatVersionLabel = (index: number): string => `${index + 1}`;

const QuestionnairePreviewV2: FunctionComponent<QuestionnairePreviewV2Props> = ({
  universeId,
  mainQuestionnaireId,
  additionalQuestionnaireId,
  onPublish,
  onBack,
  onCancel,
  actionBarContainer,
  isOverEighteenQuestionnaire,
  layout = 'Page',
  onBusyChange,
  onContentShown,
}) => {
  const isEmbedded = layout === 'Embedded';
  const queryClient = useQueryClient();
  const [currentPage, setCurrentPage] = useState<PreviewPage>(PreviewPage.VersionsTable);
  const { showToastError } = useQuestionnaireToast();
  const { locale } = useLocalization();
  const { translate, translateHTML, translateWithNamespace } = useTranslation();
  // These keys live in the questionnaire namespace, not `CreatorDashboard.Error`.
  const showUnexpectedError = useCallback(() => {
    showToastError(
      translateWithNamespace(TranslationNamespace.DeveloperQuestionnaire, 'Error.Unexpected'),
      translateWithNamespace(TranslationNamespace.DeveloperQuestionnaire, 'Message.PleaseTryAgain'),
    );
  }, [showToastError, translateWithNamespace]);

  const isU18 = !isOverEighteenQuestionnaire;

  const {
    mutateAsync: previewMultiQuestionnaire,
    data: previewData,
    isPending: isPreviewPending,
    isError: isPreviewError,
    isSuccess: isPreviewSuccess,
  } = usePreviewMultiQuestionnaireV2(universeId);

  const requestPreview = useCallback(() => {
    previewMultiQuestionnaire({
      questionnaireIds: [mainQuestionnaireId, additionalQuestionnaireId],
      localeCode: locale,
    }).catch(() => {
      // The embedded failure view already reports the error and offers a retry.
      if (!isEmbedded) {
        showUnexpectedError();
      }
    });
  }, [
    additionalQuestionnaireId,
    isEmbedded,
    locale,
    mainQuestionnaireId,
    previewMultiQuestionnaire,
    showUnexpectedError,
  ]);

  const previewRequestedRef = useRef(false);
  useEffect(() => {
    if (!mainQuestionnaireId || !additionalQuestionnaireId || previewRequestedRef.current) {
      return;
    }
    previewRequestedRef.current = true;
    requestPreview();
  }, [additionalQuestionnaireId, mainQuestionnaireId, requestPreview]);

  const preview: PreviewSubmissionsResponse | undefined = previewData;

  const policies =
    preview?.referencedContentDescriptors
      ?.filter((contentDescriptor) => contentDescriptor.complianceApiSupported)
      .map((contentDescriptor) => ({
        id: contentDescriptor.displayName ?? '',
        label: contentDescriptor.displayName ?? '',
      })) ?? [];

  const versions = generateVersions(policies);

  const descriptorUsages = preview?.ageRecommendationDetails?.descriptorUsages ?? [];

  const ageRecommendation = preview?.ageRecommendationDetails?.summary?.ageRecommendation;
  const contentMaturityLabel = ageRecommendation?.displayName ?? '';
  const isRestricted = (ageRecommendation?.minimumAge ?? 0) >= 18;

  const restrictedCountries = preview?.restrictedCountries ?? [];

  const robloxDescriptors =
    preview?.ageRecommendationDetails?.descriptorUsages
      ?.map((usage) => usage.descriptor?.displayName)
      .filter((name): name is string => Boolean(name)) ?? [];

  const ratings =
    preview?.robloxProducts?.flatMap((product) => {
      return (
        product.iarcProduct?.ratingList?.map((rating) => {
          const interactiveElements =
            rating.interactiveElementList
              ?.map((elem) => elem.localizedDisplayText)
              .filter(Boolean)
              .join(', ') ?? '';

          const iarcDescriptors =
            rating.descriptorList
              ?.map((desc) => desc.localizedDisplayText)
              .filter(Boolean)
              .join(', ') ?? '';

          return {
            systemName: rating.ratingAuthorityShortText ?? '',
            systemLabel: rating.ratingAuthorityShortText ?? '',
            regionName: rating.localizedRegionText ?? '',
            ratingCode: rating.ageRatingShortText ?? '',
            ratingLabel: rating.localizedDisplayText ?? '',
            ageRatingIconUrl: rating.ageRatingIconUrl ?? '',
            interactiveElements,
            iarcDescriptors,
            robloxDescriptors,
          };
        }) ?? []
      );
    }) ?? [];

  const sortedRatings = [...ratings].sort((a, b) => a.systemName.localeCompare(b.systemName));

  const { mutateAsync: publishQuestionnaires, isPending: isPublishing } =
    usePublishQuestionnaires(universeId);
  const [isFinishing, setIsFinishing] = useState(false);
  // Retries never republish a successful publish or re-poll a confirmed one; they call `onPublish`.
  const hasPublishedRef = useRef(false);
  const hasConfirmedRef = useRef(false);
  const existingStatusIdsRef = useRef<ReadonlySet<number>>(new Set());

  const handlePublish = async () => {
    if (!mainQuestionnaireId || !additionalQuestionnaireId) {
      showUnexpectedError();
      return;
    }

    setIsFinishing(true);
    onBusyChange?.(true);
    try {
      if (!hasPublishedRef.current) {
        if (isEmbedded) {
          existingStatusIdsRef.current = await fetchQuestionnairePublishStatusIds(
            queryClient,
            universeId,
          );
        }
        await publishQuestionnaires({
          mainQuestionnaireId,
          additionalQuestionnaireId,
        });
        hasPublishedRef.current = true;
      }
      if (isEmbedded && !hasConfirmedRef.current) {
        const outcome = await waitForQuestionnairePublishStatus(queryClient, {
          universeId,
          mainQuestionnaireId,
          additionalQuestionnaireId,
          existingStatusIds: existingStatusIdsRef.current,
        });
        if (outcome === 'failed') {
          hasPublishedRef.current = false;
          showUnexpectedError();
          return;
        }
        // A timeout means the status list is slow, not that the successful publish failed.
        hasConfirmedRef.current = true;
      }
      await onPublish();
    } catch {
      showUnexpectedError();
    } finally {
      onBusyChange?.(false);
      setIsFinishing(false);
    }
  };
  const isSubmitting = isPublishing || isFinishing;
  const isExitDisabled = isEmbedded && isSubmitting;

  const handleContinue = () => {
    setCurrentPage(PreviewPage.MaturityLabelsAndRatings);
  };

  const handleBackToVersions = () => {
    setCurrentPage(PreviewPage.VersionsTable);
  };

  const formatPolicyValue = (isVisible: boolean): string => {
    return isVisible ? translate('Label.On') : translate('Label.Off');
  };

  const hasPolicies = policies.length > 0;
  const isVersionsPage = hasPolicies && currentPage === PreviewPage.VersionsTable;

  useEffect(() => {
    if (isPreviewSuccess) {
      onContentShown?.();
    }
  }, [isPreviewSuccess, onContentShown]);

  // Covers the idle render before the request starts, as well as loading and failure.
  if (isEmbedded && !preview) {
    return (
      <StepLoadFallback
        isLoading={!isPreviewError || isPreviewPending}
        onRetry={requestPreview}
        onBack={onBack}
        onCancel={onCancel}
        actionBarContainer={actionBarContainer}
      />
    );
  }

  if (isPreviewPending) {
    return <PageLoading />;
  }

  if (isPreviewError) {
    return (
      <FailureView
        message={translate('Message.FailedToLoadPage')}
        onReload={() => window.location.reload()}
      />
    );
  }

  const actionBar = (
    <div className='flex justify-between items-center gap-medium padding-top-medium'>
      <div className='flex items-center gap-medium'>
        <Button variant='Utility' size='Medium' onClick={onCancel} isDisabled={isExitDisabled}>
          {translate('Button.Cancel')}
        </Button>
        {!isVersionsPage && isSubmitting && (
          <span className='text-body-small content-muted'>{translate('Progress.Publishing')}</span>
        )}
      </div>
      <div className='flex gap-small'>
        {isVersionsPage ? (
          <>
            <Button variant='Utility' size='Medium' onClick={onBack}>
              {translate('Button.Back')}
            </Button>
            <Button variant='Emphasis' size='Medium' onClick={handleContinue}>
              {translate('Button.Continue')}
            </Button>
          </>
        ) : (
          <>
            <Button
              variant='Utility'
              size='Medium'
              onClick={hasPolicies ? handleBackToVersions : onBack}
              isDisabled={isExitDisabled}>
              {translate('Button.Back')}
            </Button>
            <Button
              variant='Emphasis'
              size='Medium'
              onClick={handlePublish}
              isDisabled={isSubmitting || !!preview?.disableSubmitButton}
              isLoading={isSubmitting}>
              {translate('Action.Send')}
            </Button>
          </>
        )}
      </div>
    </div>
  );

  return (
    <>
      <div className='flex flex-col gap-xxlarge width-full min-width-0 clip'>
        {isVersionsPage ? (
          <>
            <div style={gridContentStyle}>
              <h2 className='text-heading-small content-emphasis margin-none'>
                {translate('Title.ReviewQuestionnaireVersionsMarch')}
              </h2>
              <p className='text-body-large content-emphasis margin-none'>
                {translate('Description.ReviewQuestionnaireVersionsMarch')}
              </p>
            </div>

            <QuestionnaireTable>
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
                        <span className='text-body-medium'>{formatVersionLabel(index)}</span>
                      </QuestionnaireTableCell>
                      {policies.map((policy) => (
                        <QuestionnaireTableCell key={policy.id}>
                          <span className='text-body-medium'>
                            {formatPolicyValue(version[policy.id])}
                          </span>
                        </QuestionnaireTableCell>
                      ))}
                    </TableRow>
                  );
                })}
              </TableBody>
            </QuestionnaireTable>
          </>
        ) : (
          <div className='flex flex-col gap-medium'>
            {isRestricted && (
              <Alert
                severity='Warning'
                variant='System'
                hasCloseAffordance={false}
                primaryActionLabel={translate('Action.LearnMore')}
                primaryActionLinkTarget={
                  <a
                    href='https://en.help.roblox.com/hc/en-us/articles/15869919570708-Restricted-Content-Policy'
                    target='_blank'
                    rel='noopener noreferrer'>
                    {translate('Action.LearnMore')}
                  </a>
                }>
                {translate('Description.RestrictedContentPreview')}
              </Alert>
            )}
            <Accordion size='Large' isContained className='gap-medium'>
              <AccordionItem defaultOpen className={ACCORDION_DIVIDER_CLASS_NAME}>
                <AccordionItemTrigger className={ACCORDION_TRIGGER_CLASS_NAME}>
                  <span className='text-heading-small content-emphasis'>
                    {translate('Title.PreviewContentMaturityRatings')}
                  </span>
                </AccordionItemTrigger>
                <AccordionItemContent className='padding-x-medium'>
                  <div style={gridContentStyle}>
                    <p className='text-body-large content-emphasis margin-none'>
                      {translate('Description.RobloxMaturityLabel')}
                    </p>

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
                              {descriptorUsages
                                .map((usage) => usage.descriptor?.displayName)
                                .filter(Boolean)
                                .map((name) => (
                                  <span key={name} className='text-body-medium'>
                                    {name}
                                  </span>
                                ))}
                              {descriptorUsages.length === 0 && (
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

              <AccordionItem defaultOpen className={ACCORDION_DIVIDER_CLASS_NAME}>
                <AccordionItemTrigger className={ACCORDION_TRIGGER_CLASS_NAME}>
                  <span className='text-heading-small content-emphasis'>
                    {translate('Title.PreviewIARCRatings')}
                  </span>
                </AccordionItemTrigger>
                <AccordionItemContent className='padding-x-medium'>
                  <div style={gridContentStyle}>
                    <p className='text-body-large content-emphasis margin-none'>
                      {translateHTML('Description.ReviewRatingsMarch', [
                        {
                          opening: 'PolicyServiceApiLinkStart',
                          closing: 'PolicyServiceApiLinkEnd',
                          content(chunks: ReactNode) {
                            return (
                              <Link href={POLICY_API_LINKS} target='_blank'>
                                {chunks}
                              </Link>
                            );
                          },
                        },
                      ])}
                    </p>

                    {isU18 && (
                      <ContextBanner
                        description={translateWithNamespace(
                          TranslationNamespace.DeveloperQuestionnaire,
                          'Description.U18IARCUnsupported',
                        )}
                        linkLabel={translate('Action.LearnMore')}
                        linkHref='https://en.help.roblox.com/hc/en-us/articles/15869919570708-Restricted-Content-Policy'
                      />
                    )}

                    <QuestionnaireTable>
                      <TableHeader>
                        <TableRow>
                          <QuestionnaireTableHeaderCell>
                            {translate('Label.RatingSystem')}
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
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {sortedRatings.length > 0 ? (
                          sortedRatings.map((rating: RatingEntry) => (
                            <TableRow key={`${rating.systemName}-${rating.ratingCode}`}>
                              <QuestionnaireTableCell>
                                <div className='flex flex-col gap-xsmall'>
                                  <span className='text-body-medium'>{rating.systemName}</span>
                                  {rating.regionName && (
                                    <span className='text-body-small content-muted'>
                                      {rating.regionName}
                                    </span>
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
                                  <span className='text-body-medium'>{rating.ratingLabel}</span>
                                </div>
                              </QuestionnaireTableCell>
                              <QuestionnaireTableCell>
                                <span className='text-body-medium'>
                                  {rating.interactiveElements}
                                </span>
                              </QuestionnaireTableCell>
                              <QuestionnaireTableCell>
                                <span className='text-body-medium'>{rating.iarcDescriptors}</span>
                              </QuestionnaireTableCell>
                              <QuestionnaireTableCell>
                                <div className='flex flex-col'>
                                  {rating.robloxDescriptors.map((name) => (
                                    <span key={name} className='text-body-medium'>
                                      {name}
                                    </span>
                                  ))}
                                  {rating.robloxDescriptors.length === 0 && (
                                    <span className='text-body-medium'>—</span>
                                  )}
                                </div>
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

              <AccordionItem defaultOpen className={ACCORDION_DIVIDER_CLASS_NAME}>
                <AccordionItemTrigger className={ACCORDION_TRIGGER_CLASS_NAME}>
                  <span className='text-heading-small content-emphasis'>
                    {translate('Title.PreviewRegionalLimitations')}
                  </span>
                </AccordionItemTrigger>
                <AccordionItemContent className='padding-x-medium'>
                  <div style={gridContentStyle}>
                    <p className='text-body-large content-emphasis margin-none'>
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
                    </p>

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
                        {restrictedCountries.length > 0 ? (
                          restrictedCountries.map((country, index) => (
                            <TableRow key={country.countryCode ?? index}>
                              <QuestionnaireTableCell>
                                <span className='text-body-medium'>
                                  {country.displayCountryName ?? '—'}
                                </span>
                              </QuestionnaireTableCell>
                              <QuestionnaireTableCell>
                                <span className='text-body-medium'>
                                  {country.displayDescriptorName ?? '—'}
                                </span>
                              </QuestionnaireTableCell>
                              <QuestionnaireTableCell>
                                <span className='text-body-medium'>
                                  {country.displayAgeRangeName ?? '—'}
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
            </Accordion>
          </div>
        )}
      </div>
      <StepActionBarPortal container={actionBarContainer}>{actionBar}</StepActionBarPortal>
    </>
  );
};

export default withTranslation(QuestionnairePreviewV2, [
  TranslationNamespace.Navigation,
  TranslationNamespace.DeveloperQuestionnaire,
  TranslationNamespace.Error,
]);
