import React, { type FunctionComponent, useCallback } from 'react';
import { Button, Link, OptionSelector } from '@rbx/foundation-ui';
import { Locale, Translate, useLocalization } from '@rbx/intl';
import PublishingErrorAlert from '../Publishing/PublishingErrorAlert';

const NAMESPACE = 'CreatorDashboard.DeveloperQuestionnaire';
const PUBLISHING_NAMESPACE = 'CreatorDashboard.Publishing';

export type TIntroChoice = 'yes' | 'no';

export type TQuestionnaireIntroProps = {
  choice: TIntroChoice | undefined;
  isPublishing?: boolean;
  isAgeVerified?: boolean;
  hideSelectedIndicator?: boolean;
  usePublishOnRobloxLabel?: boolean;
  publishErrorKey?: string;
  onSelect: (choice: TIntroChoice) => void;
  onBack: VoidFunction;
  onContinue: VoidFunction;
  onPublish: VoidFunction;
};

const QuestionnaireIntro: FunctionComponent<TQuestionnaireIntroProps> = ({
  choice,
  isPublishing = false,
  hideSelectedIndicator = false,
  usePublishOnRobloxLabel = false,
  publishErrorKey,
  onSelect,
  onBack,
  onContinue,
  onPublish,
}) => {
  const locale = useLocalization().locale ?? Locale.English;
  const hasNoRestrictedContent = choice === 'no';
  const handleSelectYes = useCallback(() => onSelect('yes'), [onSelect]);
  const handleSelectNo = useCallback(() => onSelect('no'), [onSelect]);

  return (
    <div className='flex flex-col [box-sizing:border-box] gap-large padding-y-large max-width-[640px] [.studio-webview_&]:height-[100vh] [.studio-webview_&]:padding-none'>
      <div data-publishing-transition-content className='min-height-0 grow scroll-y'>
        <div className='flex min-height-full flex-col gap-medium padding-x-large [.studio-webview_&]:padding-x-xxlarge'>
          {publishErrorKey !== undefined && (
            <PublishingErrorAlert translationKey={publishErrorKey} />
          )}

          <div className='flex flex-col gap-medium'>
            <div className='flex flex-col gap-medium'>
              <span className='text-title-large content-emphasis'>
                <Translate translationKey='Heading.TargetAgeGroup' namespace={NAMESPACE} />
              </span>
              <div className='flex flex-col gap-xsmall'>
                <span className='text-title-medium content-emphasis'>
                  <Translate translationKey='Label.RestrictedContent' namespace={NAMESPACE} />
                </span>
                <span className='text-body-medium content-muted'>
                  <Translate translationKey='Description.RestrictedContent' namespace={NAMESPACE} />{' '}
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
                </span>
              </div>
            </div>

            <div className='flex flex-col gap-small [&>button]:padding-medium [&_button:focus:not(:focus-visible)]:outline-none'>
              <OptionSelector
                layout='Horizontal'
                size='Small'
                type='Checkmark'
                hideSelectedIndicator={hideSelectedIndicator}
                label={<Translate translationKey='Questionnaire.Yes' namespace={NAMESPACE} />}
                isSelected={choice === 'yes'}
                onSelect={handleSelectYes}
              />
              <OptionSelector
                layout='Horizontal'
                size='Small'
                type='Checkmark'
                hideSelectedIndicator={hideSelectedIndicator}
                label={<Translate translationKey='Questionnaire.No' namespace={NAMESPACE} />}
                isSelected={choice === 'no'}
                onSelect={handleSelectNo}
              />
            </div>
          </div>

          <div className='grow' />
        </div>
      </div>

      <footer className='flex shrink-0 gap-small items-center justify-end padding-x-large [.studio-webview_&]:padding-x-xxlarge'>
        {hasNoRestrictedContent ? (
          <span className='text-body-small content-muted margin-right-auto'>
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
            {usePublishOnRobloxLabel ? (
              <Translate translationKey='Action.PublishOnRoblox' namespace={PUBLISHING_NAMESPACE} />
            ) : (
              <Translate translationKey='Button.Publish' namespace={NAMESPACE} />
            )}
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
