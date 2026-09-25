import type { FunctionComponent } from 'react';
import React, { useCallback } from 'react';
import { Stepper } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import QuestionnaireQuestionContainer from '../containers/QuestionnaireQuestionContainer';
import { useQuestionnaireHost } from '../contexts/QuestionnaireHostContext';
import {
  QuestionnaireSectionTelemetryProvider,
  useQuestionnaireTelemetryContext,
} from '../contexts/QuestionnaireTelemetryContext';
import type { QuestionnaireSectionStepperNavigation } from '../hooks/useQuestionnaireSectionStepper';
import useTimedQuestionnaireView from '../hooks/useTimedQuestionnaireView';
import type {
  DeepValidateSection,
  QuestionnaireResponseErrors,
  ValidatedAnswer,
} from '../interfaces/types';
import useMarkdownParser from '../parser/useMarkdownParser';

type TActiveSectionProps = {
  section: DeepValidateSection;
  answers: ValidatedAnswer[];
  errors: QuestionnaireResponseErrors;
  updateAnswer: (questionId: string, value: string, unusedChildrenQuestionIds: string[]) => void;
};

const ActiveSection: FunctionComponent<TActiveSectionProps> = ({
  section,
  answers,
  errors,
  updateAnswer,
}) => {
  const { onSectionViewed } = useQuestionnaireTelemetryContext();
  const handleSectionViewEnd = useCallback(
    (timing: Parameters<NonNullable<typeof onSectionViewed>>[1]) => {
      onSectionViewed?.(section.id, timing);
    },
    [section.id, onSectionViewed],
  );
  useTimedQuestionnaireView(!!onSectionViewed, handleSectionViewEnd);

  return (
    <QuestionnaireSectionTelemetryProvider isActive>
      {section.questions.map((question) => (
        <QuestionnaireQuestionContainer
          key={question.id}
          errors={errors}
          validatedAnswers={answers}
          question={question}
          updateAnswer={updateAnswer}
        />
      ))}
    </QuestionnaireSectionTelemetryProvider>
  );
};

export type TQuestionnaireSectionStepperBodyProps = {
  navigation: QuestionnaireSectionStepperNavigation;
  answers: ValidatedAnswer[];
  errors: QuestionnaireResponseErrors;
  introDescription?: string | null;
  showCompletionSummary?: boolean;
};

const QuestionnaireSectionStepperBody: FunctionComponent<TQuestionnaireSectionStepperBodyProps> = ({
  navigation,
  answers,
  errors,
  introDescription,
  showCompletionSummary = true,
}) => {
  const { translate } = useTranslation();
  const { parseText } = useMarkdownParser();
  const { questionnaireStepper } = useQuestionnaireHost();
  const {
    steps,
    activeStepIndex,
    activeSection,
    sectionsCount,
    completedSectionsCount,
    goToStep,
    updateAnswer,
  } = navigation;

  // Foundation's Stepper renders steps as plain list items, so map a click back to its index.
  const goToClickedStep = useCallback(
    (event: React.MouseEvent) => {
      const step =
        event.target instanceof Element ? event.target.closest('[role="listitem"]') : null;
      const index = Number(step?.getAttribute('aria-posinset')) - 1;
      if (steps[index]?.state === 'complete') {
        goToStep(index);
      }
    },
    [goToStep, steps],
  );

  if (!activeSection) {
    return null;
  }

  return (
    <>
      {showCompletionSummary && (
        <p className='text-body-medium content-default margin-none'>
          {translate('Label.SectionsCompleted', {
            completed: completedSectionsCount.toString(),
            total: sectionsCount.toString(),
          })}
        </p>
      )}
      {introDescription && (
        <div className='padding-bottom-medium'>
          {parseText(introDescription, {
            renderBody: (content, key, kind) => (
              <span
                key={key}
                className={
                  kind === 'title'
                    ? 'text-title-medium content-emphasis'
                    : 'text-body-medium content-default'
                }>
                {content}
              </span>
            ),
          })}
        </div>
      )}
      {/* Stepper has no per-step className; completed steps render .icon-filled-check. */}
      <div
        className='[&_[role=listitem]:has(.icon-filled-check)]:cursor-pointer'
        role='presentation'
        onClick={goToClickedStep}>
        <Stepper
          steps={steps}
          currentStepIndex={activeStepIndex}
          size={questionnaireStepper.size}
        />
      </div>
      <ActiveSection
        key={activeSection.id}
        section={activeSection}
        answers={answers}
        errors={errors}
        updateAnswer={updateAnswer}
      />
    </>
  );
};

export default QuestionnaireSectionStepperBody;
