import React, { type FunctionComponent, type ReactNode, useCallback, useId, useState } from 'react';
import { Alert, Button, OptionSelector, Radio, RadioGroup } from '@rbx/foundation-ui';
import { Locale, Translate, useLocalization, useTranslationWithNamespace } from '@rbx/intl';
import { CreatorAccountTooYoungTranslationKey } from '../Publishing/game-details/configureUniverseErrorUtils';
import PublishingErrorAlert from '../Publishing/PublishingErrorAlert';
import { InviteAgeRequirementTranslationKey } from '../Publishing/utils/inviteErrorUtils';
import Link from './components/shared/Link';

const NAMESPACE = 'CreatorDashboard.DeveloperQuestionnaire';
const PUBLISHING_NAMESPACE = 'CreatorDashboard.Publishing';

export type TIntroChoice = 'yes' | 'no';

const questionnaireTreatments = [0, 1, 2] as const;

/** Initial questionnaire experiment arm; 0 is the original intro. */
export type TQuestionnaireTreatment = (typeof questionnaireTreatments)[number];

/** Splits creators evenly across arms, so a creator sees the same arm everywhere. */
export const getQuestionnaireTreatment = (userId: number): TQuestionnaireTreatment =>
  questionnaireTreatments[userId % questionnaireTreatments.length];

export type TQuestionnaireIntroProps = {
  choice: TIntroChoice | undefined;
  treatment?: TQuestionnaireTreatment;
  isPublishing?: boolean;
  isAgeVerified?: boolean;
  usePublishOnRobloxLabel?: boolean;
  publishErrorKey?: string;
  /** `Start` leads with the primary action (Creator Hub); `End` trails with it (Studio). */
  actionsAlignment?: 'Start' | 'End';
  onSelect: (choice: TIntroChoice) => void;
  onBack: VoidFunction;
  onContinue: VoidFunction;
  onPublish: VoidFunction;
};

const restrictedContentCategories = ['sixteenPlus', 'eighteenPlus'] as const;

type TRestrictedContentCategory = (typeof restrictedContentCategories)[number];

type TRestrictedContentAnswers = Partial<Record<TRestrictedContentCategory, boolean>>;

const restrictedContent: Record<
  TRestrictedContentCategory,
  { question: ReactNode; description: ReactNode }
> = {
  sixteenPlus: {
    question: (
      <Translate translationKey='Label.RestrictedContentSixteenPlus' namespace={NAMESPACE} />
    ),
    description: (
      <Translate translationKey='Description.SixteenPlusRestrictedContent' namespace={NAMESPACE} />
    ),
  },
  eighteenPlus: {
    question: (
      <Translate translationKey='Label.RestrictedContentEighteenPlus' namespace={NAMESPACE} />
    ),
    description: (
      <Translate translationKey='Description.EighteenPlusRestrictedContent' namespace={NAMESPACE} />
    ),
  },
};

const QuestionnaireIntro: FunctionComponent<TQuestionnaireIntroProps> = ({
  choice: selectedChoice,
  treatment = 0,
  isPublishing = false,
  usePublishOnRobloxLabel = false,
  publishErrorKey,
  actionsAlignment = 'End',
  onSelect,
  onBack,
  onContinue,
  onPublish,
}) => {
  const locale = useLocalization().locale ?? Locale.English;
  const { translate } = useTranslationWithNamespace(NAMESPACE);
  const { translate: translatePublishing } = useTranslationWithNamespace(PUBLISHING_NAMESPACE);
  const showPublishFailure =
    publishErrorKey !== undefined &&
    publishErrorKey !== CreatorAccountTooYoungTranslationKey &&
    publishErrorKey !== InviteAgeRequirementTranslationKey;
  const idPrefix = useId();
  const handleSelectYes = useCallback(() => onSelect('yes'), [onSelect]);
  const handleSelectNo = useCallback(() => onSelect('no'), [onSelect]);
  // shortcut: per-category answers live here, so a remount after answering "yes" shows them cleared.
  const [answers, setAnswers] = useState<TRestrictedContentAnswers>(
    selectedChoice === 'no' ? { sixteenPlus: false, eighteenPlus: false } : {},
  );
  // Leaving the questionnaire clears the choice, so clear the answers with it.
  const [previousChoice, setPreviousChoice] = useState(selectedChoice);
  if (previousChoice !== selectedChoice) {
    setPreviousChoice(selectedChoice);
    if (selectedChoice === undefined) {
      setAnswers({});
    }
  }
  // Any restricted category takes the full questionnaire; publishing needs both answered no.
  const getChoice = (next: TRestrictedContentAnswers): TIntroChoice | undefined =>
    restrictedContentCategories.some((category) => next[category] === true)
      ? 'yes'
      : restrictedContentCategories.every((category) => next[category] === false)
        ? 'no'
        : undefined;
  const handleAnswer = (category: TRestrictedContentCategory, value: boolean) => {
    const next = { ...answers, [category]: value };
    setAnswers(next);
    const nextChoice = getChoice(next);
    if (nextChoice !== undefined) {
      onSelect(nextChoice);
    }
  };
  const choice = treatment === 2 ? getChoice(answers) : selectedChoice;
  const hasNoRestrictedContent = choice === 'no';
  const isStartAligned = actionsAlignment === 'Start';

  const learnMoreLink = (
    <Link
      href={`https://en.help.roblox.com/hc/${locale}/articles/15869919570708-Restricted-Content-Policy`}
      target='_blank'
      rel='noopener noreferrer'
      variant='Inline'
      size='Medium'
      color='Standard'
      underline='always'
      isExternal={false}>
      <Translate translationKey='Action.LearnMore' namespace={NAMESPACE} />
    </Link>
  );
  const categoryDescription = (category: TRestrictedContentCategory) => (
    <span className='text-body-medium content-muted'>
      <span>{restrictedContent[category].description}</span> {learnMoreLink}
    </span>
  );

  const publishDescription = hasNoRestrictedContent ? (
    <span
      className={`text-body-small content-muted ${
        isStartAligned ? 'margin-left-auto' : 'margin-right-auto'
      }`}>
      <Translate translationKey='Description.Publish' namespace={NAMESPACE} />
    </span>
  ) : null;
  const backButton = (
    <Button variant='Standard' size='Small' onClick={onBack}>
      <Translate translationKey='Button.Back' namespace={NAMESPACE} />
    </Button>
  );
  const primaryButton = hasNoRestrictedContent ? (
    <Button
      variant='Emphasis'
      size='Small'
      isLoading={isPublishing}
      isDisabled={isPublishing}
      onClick={onPublish}>
      {usePublishOnRobloxLabel ? (
        <Translate translationKey='Action.PublishOnRoblox' namespace={PUBLISHING_NAMESPACE} />
      ) : (
        <Translate translationKey='Button.Publish' namespace={NAMESPACE} />
      )}
    </Button>
  ) : (
    <Button variant='Emphasis' size='Small' isDisabled={choice === undefined} onClick={onContinue}>
      <Translate translationKey='Button.Continue' namespace={NAMESPACE} />
    </Button>
  );

  return (
    <div className='flex flex-col [box-sizing:border-box] gap-large padding-y-large max-width-[640px] [.studio-webview_&]:height-[100vh] [.studio-webview_&]:padding-none'>
      <div data-publishing-transition-content className='min-height-0 grow scroll-y'>
        <div className='flex min-height-full flex-col gap-medium padding-x-large [.studio-webview_&]:padding-x-xxlarge'>
          {showPublishFailure ? (
            <Alert severity='Error' variant='Feedback' hasCloseAffordance={false}>
              {translatePublishing('Error.SomethingWentWrongWaitAndTryAgain')}
            </Alert>
          ) : (
            publishErrorKey !== undefined && (
              <PublishingErrorAlert translationKey={publishErrorKey} />
            )
          )}

          {treatment === 2 ? (
            <div className='flex flex-col gap-large'>
              <div className='flex flex-col gap-xsmall'>
                <span className='text-title-large content-emphasis'>
                  <Translate translationKey='Heading.TargetAgeGroup' namespace={NAMESPACE} />
                </span>
                <span className='text-body-medium content-muted'>
                  <Translate
                    translationKey='Description.RestrictedContentAnyOfFollowing'
                    namespace={NAMESPACE}
                  />
                </span>
              </div>
              {restrictedContentCategories.map((category) => (
                <div key={category} className='flex flex-col gap-medium'>
                  <div className='flex flex-col gap-xsmall'>
                    <span
                      id={`${idPrefix}-${category}`}
                      className='text-title-medium content-emphasis'>
                      {restrictedContent[category].question}
                    </span>
                    <span className='[display:contents]'>{categoryDescription(category)}</span>
                  </div>
                  <RadioGroup
                    size='Small'
                    aria-labelledby={`${idPrefix}-${category}`}
                    value={answers[category] === undefined ? '' : String(answers[category])}
                    onValueChange={(value) => handleAnswer(category, value === 'true')}>
                    <Radio value='true' label={translate('Questionnaire.Yes')} />
                    <Radio value='false' label={translate('Questionnaire.No')} />
                  </RadioGroup>
                </div>
              ))}
            </div>
          ) : (
            <div className='flex flex-col gap-medium'>
              <div className='flex flex-col gap-medium'>
                <span className='text-title-large content-emphasis'>
                  <Translate translationKey='Heading.TargetAgeGroup' namespace={NAMESPACE} />
                </span>
                <div className='flex flex-col gap-xsmall'>
                  <span className='text-title-medium content-emphasis'>
                    {treatment === 1 ? (
                      <Translate
                        translationKey='Label.RestrictedContentSixteenPlus'
                        namespace={NAMESPACE}
                      />
                    ) : (
                      <Translate translationKey='Label.RestrictedContent' namespace={NAMESPACE} />
                    )}
                  </span>
                  <span className='text-body-medium content-muted'>
                    {treatment === 1 ? (
                      <Translate
                        translationKey='Description.RestrictedContentExamples'
                        namespace={NAMESPACE}
                      />
                    ) : (
                      <Translate
                        translationKey='Description.RestrictedContent'
                        namespace={NAMESPACE}
                      />
                    )}{' '}
                    {learnMoreLink}
                  </span>
                </div>
              </div>

              <div className='flex flex-col gap-small [&>button]:padding-medium [&_button:focus:not(:focus-visible)]:outline-none'>
                <OptionSelector
                  layout='Horizontal'
                  size='Small'
                  type='Checkmark'
                  label={<Translate translationKey='Questionnaire.Yes' namespace={NAMESPACE} />}
                  isSelected={choice === 'yes'}
                  onSelect={handleSelectYes}
                />
                <OptionSelector
                  layout='Horizontal'
                  size='Small'
                  type='Checkmark'
                  label={<Translate translationKey='Questionnaire.No' namespace={NAMESPACE} />}
                  isSelected={choice === 'no'}
                  onSelect={handleSelectNo}
                />
              </div>
            </div>
          )}

          <div className='grow' />
        </div>
      </div>

      <footer
        className={`flex shrink-0 gap-small items-center padding-x-large [.studio-webview_&]:padding-x-xxlarge ${
          isStartAligned ? '' : 'justify-end'
        }`}>
        {isStartAligned ? (
          <>
            {primaryButton}
            {backButton}
            {publishDescription}
          </>
        ) : (
          <>
            {publishDescription}
            {backButton}
            {primaryButton}
          </>
        )}
      </footer>
    </div>
  );
};

export default QuestionnaireIntro;
