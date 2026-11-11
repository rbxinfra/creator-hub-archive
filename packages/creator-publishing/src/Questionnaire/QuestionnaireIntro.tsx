import React, { type FunctionComponent, type ReactNode, useId, useState } from 'react';
import { Alert, Button, clsx, Radio, RadioGroup } from '@rbx/foundation-ui';
import { Locale, Translate, useLocalization, useTranslationWithNamespace } from '@rbx/intl';
import { CreatorAccountTooYoungTranslationKey } from '../Publishing/game-details/configureUniverseErrorUtils';
import PublishingErrorAlert from '../Publishing/PublishingErrorAlert';
import { InviteAgeRequirementTranslationKey } from '../Publishing/utils/inviteErrorUtils';
import Link from './components/shared/Link';

const NAMESPACE = 'CreatorDashboard.DeveloperQuestionnaire';
const PUBLISHING_NAMESPACE = 'CreatorDashboard.Publishing';

export type TIntroChoice = 'yes' | 'no';

export type TQuestionnaireIntroProps = {
  choice: TIntroChoice | undefined;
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
  useStudioV2Layout?: boolean;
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
  isPublishing = false,
  usePublishOnRobloxLabel = false,
  publishErrorKey,
  actionsAlignment = 'End',
  onSelect,
  onBack,
  onContinue,
  onPublish,
  useStudioV2Layout = false,
}) => {
  const locale = useLocalization().locale ?? Locale.English;
  const { translate } = useTranslationWithNamespace(NAMESPACE);
  const { translate: translatePublishing } = useTranslationWithNamespace(PUBLISHING_NAMESPACE);
  const showPublishFailure =
    publishErrorKey !== undefined &&
    publishErrorKey !== CreatorAccountTooYoungTranslationKey &&
    publishErrorKey !== InviteAgeRequirementTranslationKey;
  const idPrefix = useId();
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
  const choice = getChoice(answers);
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
    <div
      className={clsx(
        'flex flex-col [box-sizing:border-box] gap-large padding-y-large max-width-[640px] [.studio-webview_&]:height-[100vh] [.studio-webview_&]:padding-none',
        useStudioV2Layout && '[.studio-webview_&]:gap-none',
      )}>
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

          <div className='grow' />
        </div>
      </div>

      <footer
        className={clsx(
          'flex shrink-0 gap-small items-center padding-x-large [.studio-webview_&]:padding-x-xxlarge',
          !isStartAligned && 'justify-end',
          useStudioV2Layout && '[.studio-webview_&]:padding-top-medium',
        )}>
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
