import type { FunctionComponent } from 'react';
import React, { useCallback, useLayoutEffect, useRef } from 'react';
import { clsx, Stepper } from '@rbx/foundation-ui';
import { useQuestionnaireHost } from '../contexts/QuestionnaireHostContext';
import type { QuestionnaireSectionStepperNavigation } from '../hooks/useQuestionnaireSectionStepper';

export type TQuestionnaireSectionStepsProps = {
  navigation: Pick<QuestionnaireSectionStepperNavigation, 'steps' | 'activeStepIndex' | 'goToStep'>;
  /** Puts completed steps in the tab order, activated with Enter or Space. */
  isKeyboardNavigable?: boolean;
};

// Stepper has no per-step className; completed steps render .icon-filled-check.
const CLICKABLE_COMPLETED_STEP = '[&_[role=listitem]:has(.icon-filled-check)]:cursor-pointer';

// The Stepper scrolls horizontally, which clips an outline drawn outside a step, so draw it inside.
const FOCUSED_STEP =
  '[&_[role=listitem][tabindex]:focus-visible]:[outline:var(--stroke-thicker)_solid_var(--color-selection-start)] [&_[role=listitem][tabindex]:focus-visible]:[outline-offset:calc(-1*var(--stroke-thicker))]';

// Foundation caps each step's label column at 250px, which truncates long section names even when
// the stepper has room to spare. Raise the cap to the step's even share of the stepper (`100cqw`,
// the wrapper is the container) less its icon and icon-to-label gap; 40px covers the largest
// (Medium: 30px + 8px). Steps sit edge to edge with no connectors, so they never total more than
// the stepper's width. Crowded steppers, whose share is under 250px, keep Foundation's cap and scroll.
const STEPPER_WIDTH_CONTAINER = '[container-type:inline-size]';
const LABEL_WIDTH_CAP =
  '[&_[role=listitem]>.flex-col]:max-width-[max(250px,calc(100cqw/var(--questionnaire-step-count)_-_40px))]';

// Studio V2: label-small step labels (padded to keep descenders) and caption-small numbers.
const STUDIO_V2_STEP_TEXT =
  '[&_[role=listitem]>.flex-col>span:first-child]:text-label-small [&_[role=listitem]>.flex-col>span:first-child]:padding-y-xxsmall [&_[role=listitem]_.leading-none]:text-caption-small';

const getStepIndex = (target: EventTarget): number => {
  const step = target instanceof Element ? target.closest('[role="listitem"]') : null;
  return Number(step?.getAttribute('aria-posinset')) - 1;
};

/** The section stepper; completed steps can be clicked to return to them. */
const QuestionnaireSectionSteps: FunctionComponent<TQuestionnaireSectionStepsProps> = ({
  navigation,
  isKeyboardNavigable = false,
}) => {
  const { questionnaireStepper, useStudioV2Layout } = useQuestionnaireHost();
  const { steps, activeStepIndex, goToStep } = navigation;
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Foundation's Stepper renders steps as plain list items, so map an event back to its index.
  const goToStepAt = useCallback(
    (index: number): boolean => {
      if (steps[index]?.state !== 'complete') {
        return false;
      }
      goToStep(index);
      return true;
    },
    [goToStep, steps],
  );

  const goToClickedStep = useCallback(
    (event: React.MouseEvent) => {
      goToStepAt(getStepIndex(event.target));
    },
    [goToStepAt],
  );

  const goToKeyedStep = useCallback(
    (event: React.KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') {
        return;
      }
      if (goToStepAt(getStepIndex(event.target))) {
        event.preventDefault();
      }
    },
    [goToStepAt],
  );

  // Foundation's list items take no props, so focusability is set on the rendered nodes.
  useLayoutEffect(() => {
    if (!isKeyboardNavigable) {
      return;
    }
    wrapperRef.current?.querySelectorAll<HTMLElement>('[role="listitem"]').forEach((item) => {
      const state = steps[getStepIndex(item)]?.state;
      if (state === 'complete') {
        item.tabIndex = 0;
      } else if (state === 'current') {
        // Keeps focus on a step opened with Enter or Space.
        item.tabIndex = -1;
      } else {
        item.removeAttribute('tabindex');
      }
    });
  }, [isKeyboardNavigable, steps]);

  const stepCountStyle: React.CSSProperties & Record<'--questionnaire-step-count', number> = {
    '--questionnaire-step-count': Math.max(steps.length, 1),
  };

  return (
    <div
      ref={wrapperRef}
      className={clsx(
        STEPPER_WIDTH_CONTAINER,
        CLICKABLE_COMPLETED_STEP,
        LABEL_WIDTH_CAP,
        isKeyboardNavigable && FOCUSED_STEP,
        useStudioV2Layout && STUDIO_V2_STEP_TEXT,
      )}
      style={stepCountStyle}
      role='presentation'
      onClick={goToClickedStep}
      onKeyDown={isKeyboardNavigable ? goToKeyedStep : undefined}>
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
