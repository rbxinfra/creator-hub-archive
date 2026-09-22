/* oxlint-disable typescript/prefer-nullish-coalescing -- Lifted verbatim from apps/creator-hub/modules/questionnaire during package extraction; pre-existing findings tracked for follow-up cleanup. */
import type { FunctionComponent } from 'react';
import React, { type ReactNode, useCallback, useState } from 'react';
import { useTranslation } from '@rbx/intl';
import { Grid, makeStyles } from '@rbx/ui';
import type { HelpInfo } from '../clients/experienceQuestionnaire';
import { useQuestionnaireHost } from '../contexts/QuestionnaireHostContext';
import useMarkdownParser from '../parser/useMarkdownParser';
import HelpDialog from './HelpDialog';

const useQuestionLabelStyles = makeStyles()(() => ({
  questionText: {
    display: 'inline',
    '& p': {
      display: 'inline',
      margin: 0,
    },
  },
}));

const QUESTION_PROMPT_CLASSES = {
  BodySmall: {
    body: 'text-body-small',
    title: 'text-title-small',
  },
  BodyMedium: {
    body: 'text-body-medium',
    title: 'text-title-medium',
  },
  BodyLarge: {
    body: 'text-body-large',
    title: 'text-title-large',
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
  const { cx, classes } = useQuestionLabelStyles();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const {
    questionnaireTypography,
    questionnaireVersion: { shouldUseV2: shouldUseQuestionnaireV2 },
  } = useQuestionnaireHost();
  const questionPromptClasses = QUESTION_PROMPT_CLASSES[questionnaireTypography.questionPrompt];

  const renderQuestionPrompt = useCallback(
    (content: ReactNode, key: number, kind: 'body' | 'title') => (
      <span key={key} className={cx(questionPromptClasses[kind])}>
        {content}
      </span>
    ),
    [cx, questionPromptClasses],
  );

  const hasHelpInfo =
    shouldUseQuestionnaireV2 &&
    helpInfo &&
    (helpInfo.title || helpInfo.text || (helpInfo.examples && helpInfo.examples.length > 0));

  const handleOpenDialog = (event: React.MouseEvent) => {
    event.preventDefault();
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
  };

  return (
    <>
      <Grid item>
        <div className='inline-flex items-center wrap gap-[4px]'>
          <span className={cx(classes.questionText, questionPromptClasses.body)}>
            {parseText(questionText.trim(), {
              includeLineBreaks: true,
              renderBody: renderQuestionPrompt,
            })}
            {hasHelpInfo && (
              <button
                className='margin-left-[4px] text-body-medium content-default cursor-pointer'
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  textDecoration: 'underline',
                }}
                onClick={handleOpenDialog}
                type='button'>
                {translate('Label.ViewDetails')}
              </button>
            )}
          </span>
        </div>
        {children}
      </Grid>
      {hasHelpInfo && helpInfo && (
        <HelpDialog open={isDialogOpen} onClose={handleCloseDialog} helpInfo={helpInfo} />
      )}
    </>
  );
};

export default QuestionLabel;
