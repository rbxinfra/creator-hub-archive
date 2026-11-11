/* oxlint-disable typescript/prefer-nullish-coalescing -- Lifted verbatim from apps/creator-hub/modules/questionnaire during package extraction; pre-existing findings tracked for follow-up cleanup. */
import type { FunctionComponent } from 'react';
import React, { type ReactNode, useCallback, useState } from 'react';
import { Link } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import type { HelpInfo } from '../clients/experienceQuestionnaire';
import { useOpenQuestionnaireHelpInfo } from '../contexts/QuestionnaireHelpInfoContext';
import { useQuestionnaireHost } from '../contexts/QuestionnaireHostContext';
import useMarkdownParser from '../parser/useMarkdownParser';
import HelpDialog from './HelpDialog';

const QUESTION_PROMPT_CLASSES = {
  BodySmall: {
    body: 'text-body-small content-default',
    title: 'text-title-small content-emphasis',
  },
  BodyMedium: {
    body: 'text-body-medium content-default',
    title: 'text-title-medium content-emphasis',
  },
  BodyLarge: {
    body: 'text-body-large content-default',
    title: 'text-title-large content-emphasis',
  },
} as const;

export interface QuestionLabelProps {
  questionText: string;
  helpInfo?: HelpInfo | null;
}

const QuestionLabel: FunctionComponent<React.PropsWithChildren<QuestionLabelProps>> = ({
  questionText,
  helpInfo,
  children,
}) => {
  const { translate } = useTranslation();
  const { parseText } = useMarkdownParser();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const {
    questionnaireTypography,
    questionnaireVersion: { shouldUseV2: shouldUseQuestionnaireV2 },
    useStudioV2Layout,
  } = useQuestionnaireHost();
  const questionPromptClasses = QUESTION_PROMPT_CLASSES[questionnaireTypography.questionPrompt];

  const renderQuestionPrompt = useCallback(
    (content: ReactNode, key: number, kind: 'body' | 'title') => (
      <span key={key} className={questionPromptClasses[kind]}>
        {content}
      </span>
    ),
    [questionPromptClasses],
  );

  const openHelpInfo = useOpenQuestionnaireHelpInfo();
  // Once the panel takes over (e.g. the window widens), the dialog stays closed.
  if (openHelpInfo && isDialogOpen) {
    setIsDialogOpen(false);
  }
  const hasHelpInfo =
    shouldUseQuestionnaireV2 &&
    helpInfo &&
    (helpInfo.title || helpInfo.text || (helpInfo.examples && helpInfo.examples.length > 0));

  const handleOpenDialog = (event: React.MouseEvent) => {
    event.preventDefault();
    if (openHelpInfo && helpInfo) {
      openHelpInfo(helpInfo);
    } else {
      setIsDialogOpen(true);
    }
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
  };

  return (
    <>
      <div>
        <div className='inline-flex items-center wrap gap-[4px]'>
          <span className={`${questionPromptClasses.body} inline [&_p]:inline [&_p]:margin-none`}>
            <span className='[display:contents]'>
              {parseText(questionText.trim(), {
                includeLineBreaks: true,
                renderBody: renderQuestionPrompt,
                headerClassName: useStudioV2Layout
                  ? 'margin-bottom-[var(--gap-xsmall)]'
                  : undefined,
              })}
            </span>
            {hasHelpInfo && (
              <Link
                as='button'
                className='margin-left-[4px] !content-default'
                color='Standard'
                onClick={handleOpenDialog}
                size={questionnaireTypography.questionPrompt === 'BodySmall' ? 'Small' : undefined}
                type='button'
                underline='always'
                variant='Inline'>
                {translate('Label.ViewDetails')}
              </Link>
            )}
          </span>
        </div>
        <div className='[display:contents]'>{children}</div>
      </div>
      {hasHelpInfo && helpInfo && !openHelpInfo && (
        <HelpDialog open={isDialogOpen} onClose={handleCloseDialog} helpInfo={helpInfo} />
      )}
    </>
  );
};

export default QuestionLabel;
