import type { FunctionComponent } from 'react';
import React from 'react';
import {
  Accordion,
  AccordionItem,
  AccordionItemContent,
  AccordionItemTrigger,
} from '@rbx/foundation-ui';
import QuestionnaireFlex from '../components/shared/Flex';
import {
  ACCORDION_DIVIDER_CLASS_NAME,
  ACCORDION_TRIGGER_CLASS_NAME,
} from '../constants/questionnaireConstants';
import QuestionnaireQuestionContainer from '../containers/QuestionnaireQuestionContainer';
import { useQuestionnaireHost } from '../contexts/QuestionnaireHostContext';
import {
  QuestionnaireSectionTelemetryProvider,
  useQuestionnaireTelemetryContext,
} from '../contexts/QuestionnaireTelemetryContext';
import useTimedQuestionnaireView from '../hooks/useTimedQuestionnaireView';
import type {
  QuestionnaireResponseErrors,
  ValidatedAnswer,
  ValidatedGeneralQuestion,
} from '../interfaces/types';

type TQuestionnaireAccordionProps = {
  id: string;
  name: string;
  questions: ValidatedGeneralQuestion[];
  answers: ValidatedAnswer[];
  expanded?: boolean;
  completed?: boolean;
  violated?: boolean;
  /** Embedded layout: a 16px filled violation icon and, outside Studio, a 16px title. */
  isEmbedded?: boolean;
  onChange: (sectionId: string) => void;
  updateAnswer: (questionId: string, value: string, unusedChildrenQuestionIds: string[]) => void;
  errors: QuestionnaireResponseErrors;
};

const QuestionnaireAccordion: FunctionComponent<
  React.PropsWithChildren<TQuestionnaireAccordionProps>
> = ({
  questions,
  id,
  name,
  answers,
  errors,
  children,
  onChange,
  updateAnswer,
  expanded = false,
  completed = false,
  violated = false,
  isEmbedded = false,
}) => {
  const { onSectionViewed } = useQuestionnaireTelemetryContext();
  const { useStudioV2Layout } = useQuestionnaireHost();
  const handleSectionViewEnd = React.useCallback(
    (timing: Parameters<NonNullable<typeof onSectionViewed>>[1]) => {
      onSectionViewed?.(id, timing);
    },
    [id, onSectionViewed],
  );
  useTimedQuestionnaireView(expanded && !!onSectionViewed, handleSectionViewEnd);
  // Titles: Studio 14/20, the Manage Audience V2 dialog 16/22 (Accordion Large's Title-large),
  // the content-rating page and V1 20/24.
  let titleClassName = isEmbedded ? 'text-title-large' : 'text-heading-small';
  if (useStudioV2Layout) {
    titleClassName = 'text-title-medium';
  }

  return (
    // The section id lives on the wrapper because Foundation's trigger doesn't accept one;
    // QuestionnaireAccordions scrolls to it by id.
    <div id={id} className={ACCORDION_DIVIDER_CLASS_NAME}>
      <Accordion size={useStudioV2Layout ? 'Medium' : 'Large'} isContained>
        <AccordionItem isOpen={expanded} onOpenChange={() => onChange(id)}>
          <AccordionItemTrigger className={ACCORDION_TRIGGER_CLASS_NAME}>
            <span className='flex items-center justify-between gap-medium width-full'>
              <span className={`${titleClassName} content-emphasis`}>{name}</span>
              {violated && (
                <span
                  aria-hidden
                  data-testid={`${id}-violated-icon`}
                  className={`icon content-system-alert shrink-0 ${
                    isEmbedded
                      ? 'icon-filled-triangle-exclamation size-400'
                      : 'icon-regular-triangle-exclamation size-500'
                  }`}
                />
              )}
              {!violated && completed && (
                <span
                  aria-hidden
                  data-testid={`${id}-completed-icon`}
                  className='icon icon-regular-circle-check content-system-success size-500 shrink-0'
                />
              )}
            </span>
          </AccordionItemTrigger>
          <AccordionItemContent className='padding-x-medium'>
            <QuestionnaireSectionTelemetryProvider isActive={expanded}>
              {questions.map((question) => (
                <QuestionnaireQuestionContainer
                  errors={errors}
                  validatedAnswers={answers}
                  key={question.id}
                  question={question}
                  updateAnswer={updateAnswer}
                />
              ))}
              <QuestionnaireFlex gap={10}>{children}</QuestionnaireFlex>
            </QuestionnaireSectionTelemetryProvider>
          </AccordionItemContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
};

export default QuestionnaireAccordion;
