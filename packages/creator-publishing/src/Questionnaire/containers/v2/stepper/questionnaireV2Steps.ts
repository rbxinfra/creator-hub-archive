export type TQuestionnaireV2MainStepKey = 'appType' | 'contentQuestions';
/** Stable names for the V2 questionnaire steps, also reported as `step_name` on step views. */
export type TQuestionnaireV2StepKey =
  | 'gameDetails'
  | TQuestionnaireV2MainStepKey
  | 'robloxQuestions'
  | 'preview';

const STEP_KEYS: readonly TQuestionnaireV2StepKey[] = [
  'appType',
  'contentQuestions',
  'robloxQuestions',
  'preview',
];

/** App type is its own step only when the main questionnaire has a single section. */
export const getQuestionnaireV2StepKeys = ({
  hasAppTypeStep,
  hasGameDetailsStep = false,
}: {
  hasAppTypeStep: boolean;
  hasGameDetailsStep?: boolean;
}): readonly TQuestionnaireV2StepKey[] => {
  const steps = hasAppTypeStep ? STEP_KEYS : STEP_KEYS.slice(1);
  return hasGameDetailsStep ? ['gameDetails', ...steps] : steps;
};

export const isQuestionnaireV2MainStep = (
  key: TQuestionnaireV2StepKey,
): key is TQuestionnaireV2MainStepKey => key === 'appType' || key === 'contentQuestions';
