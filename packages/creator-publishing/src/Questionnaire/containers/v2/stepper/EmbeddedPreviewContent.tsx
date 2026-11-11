import type { FunctionComponent, ReactNode } from 'react';
import React from 'react';
import {
  Accordion,
  AccordionItem,
  AccordionItemContent,
  AccordionItemTrigger,
  Alert,
  ContextBanner,
  Icon,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import type { PreviewSubmissionsResponse } from '../../../clients/experienceQuestionnaire';
import Link from '../../../components/shared/Link';
import { POLICY_API_LINKS } from '../../../constants/questionnaireConstants';
import { TranslationNamespace } from '../../../constants/translationNamespaces';
import renderAlertBodyText from '../../../parser/renderAlertBodyText';
import useMarkdownParser from '../../../parser/useMarkdownParser';
import IarcSummaryTable from '../IarcSummaryTable';
import {
  getPreviewPolicies,
  getSortedPreviewRatings,
  RESTRICTED_CONTENT_POLICY_URL,
  RESTRICTED_MINIMUM_AGE,
} from './questionnairePreviewData';
import {
  PreviewIarcRatingsTable,
  PreviewMaturityRatingTable,
  PreviewRegionalLimitationsTable,
  PreviewVersionsTable,
} from './QuestionnairePreviewTables';
import StepSkeleton from './StepSkeleton';

interface EmbeddedPreviewContentProps {
  /** Skeletons stand in for the preview's data until it loads. */
  preview?: PreviewSubmissionsResponse;
  isOverEighteenQuestionnaire: boolean;
  /** `proposal` shows a moderator's proposed rating in the over-18 sections at any age. */
  variant?: 'preview' | 'proposal';
}

const SectionContent: FunctionComponent<{ children: ReactNode }> = ({ children }) => (
  <AccordionItemContent>
    <div className='flex flex-col gap-small padding-top-xsmall padding-bottom-xxlarge'>
      {children}
    </div>
  </AccordionItemContent>
);

const SectionDescription: FunctionComponent<{ children: ReactNode }> = ({ children }) => (
  <p className='text-body-small content-default margin-none'>{children}</p>
);

const SectionSkeleton: FunctionComponent = () => (
  <StepSkeleton className='width-full height-[50px]' />
);

const EmbeddedPreviewContent: FunctionComponent<EmbeddedPreviewContentProps> = ({
  preview,
  isOverEighteenQuestionnaire,
  variant = 'preview',
}) => {
  const { translate, translateHTML, translateWithNamespace } = useTranslation();
  const { parseText } = useMarkdownParser();
  const isProposal = variant === 'proposal';
  // A proposal always rates the over-18 IARC questionnaire.
  const showsOverEighteenSections = isOverEighteenQuestionnaire || isProposal;

  const ratings = getSortedPreviewRatings(preview);
  const policies = getPreviewPolicies(preview);
  // Only tables of 3+ columns get the 237px minimum, so two-column ones split the width evenly.
  const hasFixedWidthVersionColumns = policies.length > 1;
  const restrictedCountries = preview?.restrictedCountries ?? [];
  const ageRecommendation = preview?.ageRecommendationDetails?.summary?.ageRecommendation;
  const isRestricted = (ageRecommendation?.minimumAge ?? 0) >= RESTRICTED_MINIMUM_AGE;
  const renderMessage = (message: string) =>
    parseText(message, { renderBody: renderAlertBodyText });

  const learnMoreLink = (
    <Link
      href={RESTRICTED_CONTENT_POLICY_URL}
      target='_blank'
      rel='noopener noreferrer'
      size='Small'
      underline='always'>
      {translate('Action.LearnMore')}
    </Link>
  );

  const regionalDescription = translateHTML('Description.NonCompliantRegions', [
    {
      opening: 'policyApisLinkStart',
      closing: 'policyApisLinkEnd',
      content(chunks: ReactNode) {
        return (
          <Link href={POLICY_API_LINKS} target='_blank' rel='noopener noreferrer'>
            {chunks}
          </Link>
        );
      },
    },
  ]);

  return (
    <div className='flex flex-col gap-large'>
      {preview?.userErrorMessage && (
        <Alert severity='Error' variant='Feedback' hasCloseAffordance={false}>
          {renderMessage(preview.userErrorMessage)}
        </Alert>
      )}
      {preview?.userWarningMessage && (
        <Alert severity='Warning' variant='Feedback' hasCloseAffordance={false}>
          {renderMessage(preview.userWarningMessage)}
        </Alert>
      )}
      {isRestricted ? (
        // The service's info message already explains 18+ content, so it replaces the fallback copy.
        <Alert severity='Warning' variant='Feedback' hasCloseAffordance={false}>
          <div className='flex flex-col gap-xsmall text-body-small content-default'>
            {preview?.userInfoMessage ? (
              <div>{renderMessage(preview.userInfoMessage)}</div>
            ) : (
              <span>{translate('Description.RestrictedContentPreview')}</span>
            )}
            <span>{learnMoreLink}</span>
          </div>
        </Alert>
      ) : (
        preview?.userInfoMessage && (
          <Alert severity='Info' variant='Feedback' hasCloseAffordance={false}>
            {renderMessage(preview.userInfoMessage)}
          </Alert>
        )
      )}

      <Accordion size='Medium' hasDivider>
        {showsOverEighteenSections ? (
          <>
            <AccordionItem defaultOpen>
              <AccordionItemTrigger>{translate('Title.Summary')}</AccordionItemTrigger>
              <SectionContent>
                {preview ? (
                  <IarcSummaryTable proposedPreview={preview} hasFixedWidthColumns />
                ) : (
                  <SectionSkeleton />
                )}
              </SectionContent>
            </AccordionItem>
            <AccordionItem defaultOpen>
              <AccordionItemTrigger>{translate('Title.MoreContentRatings')}</AccordionItemTrigger>
              <SectionContent>
                {preview ? (
                  <PreviewIarcRatingsTable ratings={ratings} hasFixedWidthColumns />
                ) : (
                  <SectionSkeleton />
                )}
              </SectionContent>
            </AccordionItem>
          </>
        ) : (
          <>
            <AccordionItem defaultOpen>
              <AccordionItemTrigger>
                {translate('Title.PreviewContentMaturityRatings')}
              </AccordionItemTrigger>
              <SectionContent>
                {preview ? (
                  <>
                    <SectionDescription>
                      {translate('Description.RobloxMaturityLabel')}
                    </SectionDescription>
                    <PreviewMaturityRatingTable preview={preview} />
                  </>
                ) : (
                  <SectionSkeleton />
                )}
              </SectionContent>
            </AccordionItem>
            <AccordionItem defaultOpen>
              <AccordionItemTrigger>{translate('Title.PreviewIARCRatings')}</AccordionItemTrigger>
              <SectionContent>
                {preview ? (
                  <>
                    <div className='flex flex-col gap-xsmall'>
                      <SectionDescription>
                        {translate('Description.MoreContentRatings')}
                      </SectionDescription>
                      <ContextBanner
                        variant='Emphasis'
                        density='Compact'
                        leading={<Icon name='icon-regular-circle-i' size='Small' />}
                        trailing={learnMoreLink}>
                        {translateWithNamespace(
                          TranslationNamespace.DeveloperQuestionnaire,
                          'Description.U18IARCUnsupported',
                        )}
                      </ContextBanner>
                    </div>
                    <PreviewIarcRatingsTable ratings={ratings} hasFixedWidthColumns />
                  </>
                ) : (
                  <SectionSkeleton />
                )}
              </SectionContent>
            </AccordionItem>
          </>
        )}
        <AccordionItem defaultOpen>
          <AccordionItemTrigger>
            {showsOverEighteenSections
              ? translate('Title.NonCompliantRegions')
              : translate('Title.PreviewRegionalLimitations')}
          </AccordionItemTrigger>
          <SectionContent>
            <SectionDescription>{regionalDescription}</SectionDescription>
            {preview ? (
              <PreviewRegionalLimitationsTable
                restrictedCountries={restrictedCountries}
                hasFixedWidthColumns
              />
            ) : (
              <SectionSkeleton />
            )}
          </SectionContent>
        </AccordionItem>
        {policies.length > 0 && (
          <AccordionItem defaultOpen>
            <AccordionItemTrigger>
              {translate('Title.ReviewQuestionnaireVersionsMarch')}
            </AccordionItemTrigger>
            <SectionContent>
              <SectionDescription>
                {translate('Description.ReviewQuestionnaireVersionsMarch')}
              </SectionDescription>
              <PreviewVersionsTable
                policies={policies}
                hasFixedWidthColumns={hasFixedWidthVersionColumns}
              />
            </SectionContent>
          </AccordionItem>
        )}
      </Accordion>
    </div>
  );
};

export default EmbeddedPreviewContent;
