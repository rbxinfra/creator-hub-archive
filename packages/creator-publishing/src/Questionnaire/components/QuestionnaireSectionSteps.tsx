import type { FunctionComponent } from 'react';
import React, { useCallback } from 'react';
import { clsx, Stepper } from '@rbx/foundation-ui';
import { useQuestionnaireHost } from '../contexts/QuestionnaireHostContext';
import type { QuestionnaireSectionStepperNavigation } from '../hooks/useQuestionnaireSectionStepper';

export type TQuestionnaireSectionStepsProps = {
  navigation: Pick<QuestionnaireSectionStepperNavigation, 'steps' | 'activeStepIndex' | 'goToStep'>;
};

// Stepper has no per-step className; completed steps render .icon-filled-check.
const CLICKABLE_COMPLETED_STEP = '[&_[role=listitem]:has(.icon-filled-check)]:cursor-pointer';

// Foundation caps each step's label column at 250px, which truncates long section names even when
// the stepper has room to spare. Raise the cap to the step's even share of the stepper (`100cqw`,
// the wrapper is the container) less its icon and icon-to-label gap; 40px covers the largest
// (Medium: 30px + 8px). Steps sit edge to edge with no connectors, so they never total more than
// the stepper's width. Crowded steppers, whose share is under 250px, keep Foundation's cap and scroll.
const STEPPER_WIDTH_CONTAINER = '[container-type:inline-size]';
const LABEL_WIDTH_CAP =
  '[&_[role=listitem]>.flex-col]:max-width-[max(250px,calc(100cqw/var(--questionnaire-step-count)_-_40px))]';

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

  const stepCountStyle: React.CSSProperties & Record<'--questionnaire-step-count', number> = {
    '--questionnaire-step-count': Math.max(steps.length, 1),
  };

  return (
    <div
      className={clsx(STEPPER_WIDTH_CONTAINER, CLICKABLE_COMPLETED_STEP, LABEL_WIDTH_CAP)}
      style={stepCountStyle}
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
