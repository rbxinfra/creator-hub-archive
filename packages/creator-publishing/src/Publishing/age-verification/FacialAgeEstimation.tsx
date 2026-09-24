import type { FunctionComponent } from 'react';
import React from 'react';
import { Button, Icon } from '@rbx/foundation-ui';
import { Translate } from '@rbx/intl';
import PublishingErrorAlert from '../PublishingErrorAlert';

const PublishingNamespace = 'CreatorDashboard.Publishing';
const ControlsNamespace = 'CreatorDashboard.Controls';

export type TFacialAgeEstimationProps = {
  onBack: VoidFunction;
  onContinue: VoidFunction;
  isLoading?: boolean;
  isAgeVerificationBlocked?: boolean;
  isInvitingEarlyTesters?: boolean;
  publishErrorKey?: string;
};

type TIllustrationIcon = 'icon-regular-photo-camera-face' | 'icon-regular-shield-lock';

const IllustrationCard: FunctionComponent<{ icon: TIllustrationIcon }> = ({ icon }) => (
  <div className='flex size-3000 items-center justify-center radius-medium bg-surface-100 stroke-thin stroke-default'>
    <Icon name={icon} size='XLarge' className='content-emphasis' />
  </div>
);

const FacialAgeEstimationIllustration: FunctionComponent = () => (
  <div className='relative flex height-[180px] width-full items-center justify-center' aria-hidden>
    <div className='[transform:rotate(-15deg)] [z-index:1]'>
      <IllustrationCard icon='icon-regular-photo-camera-face' />
    </div>
    <div className='margin-left-[-40px] [transform:rotate(15deg)]'>
      <IllustrationCard icon='icon-regular-shield-lock' />
    </div>
  </div>
);

const FacialAgeEstimation: FunctionComponent<TFacialAgeEstimationProps> = ({
  onBack,
  onContinue,
  isLoading = false,
  isAgeVerificationBlocked = false,
  isInvitingEarlyTesters = false,
  publishErrorKey,
}) => (
  <div className='flex height-[560px] max-width-[640px] flex-col'>
    <div data-publishing-transition-content className='min-height-0 grow scroll-y'>
      <div className='flex min-height-full flex-col gap-medium padding-x-xxlarge padding-top-small [.studio-webview_&]:padding-top-none'>
        {publishErrorKey !== undefined && <PublishingErrorAlert translationKey={publishErrorKey} />}
        <div className='flex flex-col gap-xxsmall'>
          <h1 className='text-title-large content-emphasis margin-none'>
            <Translate
              namespace={PublishingNamespace}
              translationKey={
                isInvitingEarlyTesters
                  ? 'Heading.VerifyAgeBeforeInvitingEarlyTesters'
                  : 'Heading.VerifyHumanAndPublish'
              }
            />
          </h1>
          <p className='text-body-medium content-muted margin-none'>
            <Translate
              namespace={PublishingNamespace}
              translationKey='Description.FacialAgeEstimation'
            />
          </p>
        </div>
        <div className='flex grow items-center justify-center'>
          <FacialAgeEstimationIllustration />
        </div>
      </div>
    </div>
    <footer className='flex shrink-0 items-center justify-end gap-small padding-x-xxlarge padding-top-medium padding-bottom-xxlarge [.studio-webview_&]:padding-bottom-none'>
      <Button type='button' size='Small' variant='Standard' onClick={onBack}>
        <Translate namespace={ControlsNamespace} translationKey='Action.Back' />
      </Button>
      {!isAgeVerificationBlocked && (
        <Button
          type='button'
          size='Small'
          variant='Emphasis'
          isLoading={isLoading}
          isDisabled={isLoading}
          onClick={onContinue}>
          <Translate namespace={ControlsNamespace} translationKey='Action.Continue' />
        </Button>
      )}
    </footer>
  </div>
);

export default FacialAgeEstimation;
