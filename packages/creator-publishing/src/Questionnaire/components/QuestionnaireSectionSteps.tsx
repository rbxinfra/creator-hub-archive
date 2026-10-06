import type { FunctionComponent } from 'react';
import React, { useCallback } from 'react';
import { Stepper } from '@rbx/foundation-ui';
import { useQuestionnaireHost } from '../contexts/QuestionnaireHostContext';
import type { QuestionnaireSectionStepperNavigation } from '../hooks/useQuestionnaireSectionStepper';

export type TQuestionnaireSectionStepsProps = {
  navigation: Pick<QuestionnaireSectionStepperNavigation, 'steps' | 'activeStepIndex' | 'goToStep'>;
};

/** The section stepper; completed steps can be clicked to return to them. */
const QuestionnaireSectionSteps: FunctionComponent<TQuestionnaireSectionStepsProps> = ({
  navigation,
}) => {
  const { questionnaireStepper } = useQuestionnaireHost();
  const { steps, activeStepIndex, goToStep } = navigation;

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

  return (
    // Stepper has no per-step className; completed steps render .icon-filled-check.
    <div
      className='[&_[role=listitem]:has(.icon-filled-check)]:cursor-pointer'
      role='presentation'
      onClick={goToClickedStep}>
      {/* Stepper hides its scrollbar only via `scrollbar-width`, which WebKit < 18.2 ignores in
          favour of Studio's styled `::-webkit-scrollbar`. */}
      <Stepper
        className='[&::-webkit-scrollbar]:[display:none]'
        steps={steps}
        currentStepIndex={activeStepIndex}
        size={questionnaireStepper.size}
      />
    </div>
  );
};

export default QuestionnaireSectionSteps;
