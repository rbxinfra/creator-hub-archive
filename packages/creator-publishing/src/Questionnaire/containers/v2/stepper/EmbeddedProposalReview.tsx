import type { FunctionComponent } from 'react';
import React, { useEffect, useRef, useState } from 'react';
import { Alert } from '@rbx/foundation-ui';
import { useLocalization, useTranslation } from '@rbx/intl';
import type { PreviewSubmissionsResponse } from '../../../clients/experienceQuestionnaire';
import { CONTENT_RATINGS_DOCS_URL } from '../../../constants/questionnaireConstants';
import formatProposedSubmissionDate from '../../../utils/formatProposedSubmissionDate';
import EmbeddedPreviewContent from './EmbeddedPreviewContent';
import EmbeddedQuestionnaireHeader from './EmbeddedQuestionnaireHeader';
import QuestionnaireStepFooter from './QuestionnaireStepFooter';
import { EMBEDDED_SCROLL_BODY_CLASS_NAME } from './questionnaireStepperLayout';

export interface EmbeddedProposalReviewProps {
  /** Skeletons stand in for the proposed rating until it loads. */
  proposedPreview?: PreviewSubmissionsResponse;
  submittedUtc?: Date | null;
  isOverEighteenQuestionnaire: boolean;
  /** Over-18 on the proposal's questionnaire: Edit replaces Start questionnaire. */
  canEdit: boolean;
  /** Blocks Accept until the experience has the details a rating needs. */
  isMetadataIncomplete: boolean;
  isAccepting: boolean;
  isEditing: boolean;
  onAccept: () => void;
  /** Edits the proposed answers. */
  onEdit: () => void;
  /** Without Edit, answers the questionnaire from the creator's own draft. */
  onStart: () => void;
  /** Called when the proposed rating, not its skeletons, shows. */
  onContentShown?: () => void;
  /** The exits while the proposed rating loads; once it shows, Figma has none. */
  onCancel: () => void;
  onBack: () => void;
}

/** A moderator's proposed rating to accept, or to edit if allowed and answer anew if not. */
const EmbeddedProposalReview: FunctionComponent<EmbeddedProposalReviewProps> = ({
  proposedPreview,
  submittedUtc,
  isOverEighteenQuestionnaire,
  canEdit,
  isMetadataIncomplete,
  isAccepting,
  isEditing,
  onAccept,
  onEdit,
  onStart,
  onContentShown,
  onCancel,
  onBack,
}) => {
  const { translate } = useTranslation();
  const { locale } = useLocalization();
  const [isRolloutAlertShown, setIsRolloutAlertShown] = useState(true);
  const isLoading = proposedPreview === undefined;
  const isBusy = isAccepting || isEditing;

  useEffect(() => {
    if (!isLoading) {
      onContentShown?.();
    }
  }, [isLoading, onContentShown]);

  const startLabel = translate('Action.StartQuestionnaire');
  // A refused Edit unmounts its focused button, so focus moves to Start questionnaire in its place.
  const footerRef = useRef<HTMLDivElement>(null);
  const hasOfferedEditRef = useRef(false);
  useEffect(() => {
    if (canEdit) {
      hasOfferedEditRef.current = true;
      return;
    }
    if (!hasOfferedEditRef.current || isBusy) {
      return;
    }
    hasOfferedEditRef.current = false;
    // Lost focus lands on the body, or on a dialog's focus trap around the footer.
    const footer = footerRef.current;
    if (footer && document.activeElement?.contains(footer)) {
      Array.from(footer.querySelectorAll('button'))
        .find((button) => button.textContent === startLabel)
        ?.focus();
    }
  }, [canEdit, isBusy, startLabel]);

  const viewDetailsLabel = translate('Action.ViewDetails');

  return (
    <div className='flex flex-col height-full min-height-0 width-full'>
      {/* Only the footer stays put; the header scrolls with the ratings. */}
      <div data-testid='questionnaire-scroll-body' className={EMBEDDED_SCROLL_BODY_CLASS_NAME}>
        <div className='shrink-0 flex flex-col gap-xxlarge padding-bottom-medium'>
          {isRolloutAlertShown && (
            <Alert
              severity='Info'
              variant='Feedback'
              primaryActionLabel={viewDetailsLabel}
              primaryActionLinkTarget={
                // Alert action links are Medium; Studio's WebView uses Small.
                <a
                  className='[.studio-webview_&]:text-body-small'
                  href={CONTENT_RATINGS_DOCS_URL}
                  target='_blank'
                  rel='noopener noreferrer'>
                  {viewDetailsLabel}
                </a>
              }
              onDismiss={() => setIsRolloutAlertShown(false)}
              closeLabel={translate('Action.Close' /* in TranslationNamespace.Controls */)}>
              {translate('Description.IARCQuestionnaireOverviewBannerMarch')}
            </Alert>
          )}
          <EmbeddedQuestionnaireHeader
            paragraphs={[
              translate('Heading.HelpPlayersFindYourGame'),
              translate('Description.IarcQuestionnaireAgeRatingIntro'),
              translate('Description.IarcQuestionnaireKidsAndSelectReview'),
              translate('Description.IarcQuestionnaireProposedDate', {
                date: formatProposedSubmissionDate(submittedUtc, locale),
              }),
              translate('Description.IarcQuestionnaireAcceptTerms'),
            ]}
          />
        </div>
        <div className='flex flex-col gap-large padding-bottom-medium'>
          {isMetadataIncomplete && (
            <Alert severity='Warning' variant='Feedback' hasCloseAffordance={false}>
              <span className='flex flex-col'>
                <span className='text-label-medium content-emphasis'>
                  {translate('Alert.QuestionnaireMetadataIncompleteTitle')}
                </span>
                <span>{translate('Alert.QuestionnaireMetadataIncompleteMessage')}</span>
              </span>
            </Alert>
          )}
          <div inert={isLoading} aria-busy={isLoading}>
            <EmbeddedPreviewContent
              preview={proposedPreview}
              isOverEighteenQuestionnaire={isOverEighteenQuestionnaire}
              variant='proposal'
            />
          </div>
        </div>
      </div>
      <div ref={footerRef} className='shrink-0 [.studio-webview_&]:padding-x-xxlarge'>
        {isLoading ? (
          <QuestionnaireStepFooter onCancel={onCancel} onBack={onBack} />
        ) : (
          <QuestionnaireStepFooter
            secondaryActions={[
              canEdit
                ? {
                    label: translate('Action.Edit'),
                    onClick: onEdit,
                    isDisabled: isAccepting,
                    isLoading: isEditing,
                  }
                : {
                    label: startLabel,
                    onClick: onStart,
                    isDisabled: isBusy,
                  },
            ]}
            primaryAction={{
              label: translate('Button.Accept'),
              onClick: onAccept,
              isDisabled:
                isEditing || isMetadataIncomplete || !!proposedPreview?.disableSubmitButton,
              isLoading: isAccepting,
            }}
          />
        )}
      </div>
    </div>
  );
};

export default EmbeddedProposalReview;
