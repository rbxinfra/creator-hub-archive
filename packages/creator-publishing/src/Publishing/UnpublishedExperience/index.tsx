import React, { type FunctionComponent } from 'react';
import videoGameDark from '@rbx/foundation-images/pictograms/video_game_dark.svg';
import videoGameLight from '@rbx/foundation-images/pictograms/video_game_light.svg';
import { Button } from '@rbx/foundation-ui';
import { Translate } from '@rbx/intl';
import { useThemeMode } from '@rbx/settings';

type TUnpublishedExperienceProps = {
  onOpenStudio: VoidFunction;
};

const PublishingNamespace = 'CreatorDashboard.Publishing';

const UnpublishedExperience: FunctionComponent<TUnpublishedExperienceProps> = ({
  onOpenStudio,
}) => {
  const { themeMode } = useThemeMode();

  return (
    <div
      data-publishing-transition-content
      className='margin-x-auto flex width-full max-width-[480px] flex-col items-center padding-top-[--size-2500]'>
      <img src={themeMode === 'dark' ? videoGameDark : videoGameLight} alt='' />
      <div className='flex width-full flex-col items-center gap-[6px] text-align-x-center'>
        <h2 className='margin-none text-heading-medium content-emphasis'>
          <Translate translationKey='Heading.GameNotPublish' namespace={PublishingNamespace} />
        </h2>
        <span className='text-body-medium content-default'>
          <Translate translationKey='Description.GameNotPublish' namespace={PublishingNamespace} />
        </span>
      </div>
      <div className='padding-top-xlarge'>
        <Button type='button' variant='Emphasis' size='Medium' onClick={onOpenStudio}>
          <Translate
            translationKey='Action.OpenInStudio'
            namespace={PublishingNamespace}
            fallback='Open in Studio'
          />
        </Button>
      </div>
    </div>
  );
};

export default UnpublishedExperience;
