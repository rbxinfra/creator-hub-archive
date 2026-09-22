import React, { type FunctionComponent, useCallback } from 'react';
import { Alert, Button, Icon, Link, OptionSelector } from '@rbx/foundation-ui';
import { Translate } from '@rbx/intl';

const NAMESPACE = 'CreatorDashboard.DeveloperQuestionnaire';
const CreationsNamespace = 'CreatorDashboard.Creations';

export type TIntroChoice = 'yes' | 'no';

export type TQuestionnaireIntroProps = {
  choice: TIntroChoice | undefined;
  isPublishing?: boolean;
  isAgeVerified?: boolean;
  publishErrorKey?: string;
  onSelect: (choice: TIntroChoice) => void;
  onBack: VoidFunction;
  onContinue: VoidFunction;
  onPublish: VoidFunction;
};

const noop = () => {};

const QuestionnaireIntro: FunctionComponent<TQuestionnaireIntroProps> = ({
  choice,
  isPublishing = false,
  isAgeVerified = true,
  publishErrorKey,
  onSelect,
  onBack,
  onContinue,
  onPublish,
}) => {
  const showPublish = choice === 'no' && isAgeVerified;
  const hasNoRestrictedContent = choice === 'no';
  const handleSelectYes = useCallback(() => onSelect('yes'), [onSelect]);
  const handleSelectNo = useCallback(() => onSelect('no'), [onSelect]);

  return (
    <div className='flex flex-col height-[100vh] [box-sizing:border-box] gap-large padding-large max-width-[640px] [.studio-webview_&]:padding-none'>
      <div className='min-height-0 grow scroll-y'>
        <div className='flex min-height-full flex-col gap-large [.studio-webview_&]:padding-x-xxlarge'>
          {publishErrorKey !== undefined && (
            <Alert severity='Error' variant='Feedback' hasCloseAffordance={false}>
              <Translate namespace={CreationsNamespace} translationKey={publishErrorKey} />
            </Alert>
          )}

          <span className='text-title-large content-emphasis'>
            <Translate translationKey='Heading.TargetAgeGroup' namespace={NAMESPACE} />
          </span>

          <div className='flex flex-col gap-medium'>
            <div className='flex flex-col gap-xsmall'>
              <span className='text-title-medium content-emphasis'>
                <Translate translationKey='Label.RestrictedContent' namespace={NAMESPACE} />
              </span>
              <span className='text-body-medium content-muted'>
                <Translate translationKey='Description.RestrictedContent' namespace={NAMESPACE} />{' '}
                <Link
                  as='button'
                  type='button'
                  variant='Inline'
                  color='Standard'
                  underline='always'
                  onClick={noop}>
                  <Translate translationKey='Action.LearnMore' namespace={NAMESPACE} />
                </Link>
              </span>
            </div>

            <div className='flex flex-col gap-small'>
              <OptionSelector
                layout='Horizontal'
                size='Small'
                type='Radio'
                hideSelectedIndicator
                label={<Translate translationKey='Questionnaire.Yes' namespace={NAMESPACE} />}
                isSelected={choice === 'yes'}
                onSelect={handleSelectYes}
              />
              <OptionSelector
                layout='Horizontal'
                size='Small'
                type='Radio'
                hideSelectedIndicator
                label={<Translate translationKey='Questionnaire.No' namespace={NAMESPACE} />}
                isSelected={choice === 'no'}
                onSelect={handleSelectNo}
              />
            </div>
          </div>

          <div className='grow' />
        </div>
      </div>

      <footer className='flex shrink-0 gap-large items-center justify-end [.studio-webview_&]:padding-x-xxlarge'>
        {showPublish ? (
          <span className='flex gap-xsmall items-center text-body-small content-muted margin-right-auto'>
            <Icon name='icon-regular-shield-check' size='Small' className='content-muted' />
            <Translate translationKey='Description.Publish' namespace={NAMESPACE} />
          </span>
        ) : null}
        <Button variant='Standard' size='Small' onClick={onBack}>
          <Translate translationKey='Button.Back' namespace={NAMESPACE} />
        </Button>
        {hasNoRestrictedContent ? (
          <Button
            variant='Emphasis'
            size='Small'
            isLoading={isPublishing}
            isDisabled={isPublishing}
            onClick={onPublish}>
            <Translate
              translationKey={showPublish ? 'Button.Publish' : 'Button.Continue'}
              namespace={NAMESPACE}
            />
          </Button>
        ) : (
          <Button
            variant='Emphasis'
            size='Small'
            isDisabled={choice === undefined}
            onClick={onContinue}>
            <Translate translationKey='Button.Continue' namespace={NAMESPACE} />
          </Button>
        )}
      </footer>
    </div>
  );
};

export default QuestionnaireIntro;
