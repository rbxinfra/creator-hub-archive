import type { FunctionComponent } from 'react';
import React, { useCallback, useState } from 'react';
import { Button, Icon } from '@rbx/foundation-ui';
import { Translate } from '@rbx/intl';

export type TLoadErrorProps = {
  onRefresh: VoidFunction;
};

const PublishingNamespace = 'CreatorDashboard.Publishing';

const LoadError: FunctionComponent<TLoadErrorProps> = ({ onRefresh }) => {
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = useCallback(() => {
    setIsRefreshing(true);
    onRefresh();
  }, [onRefresh]);

  return (
    <main className='flex height-[800px] max-width-[640px] flex-col'>
      <div className='flex grow flex-col items-center justify-center gap-xxsmall padding-x-xxlarge text-align-x-center'>
        <Icon
          size='XXLarge'
          name='icon-regular-triangle-exclamation'
          className='height-1800 width-1800'
        />
        <h1 className='margin-none text-title-large content-emphasis'>
          <Translate namespace={PublishingNamespace} translationKey='Heading.TroubleLoading' />
        </h1>
        <p className='margin-none text-body-medium content-muted'>
          <Translate
            namespace={PublishingNamespace}
            translationKey='Description.RefreshToTryAgain'
          />
        </p>
      </div>
      <footer className='flex items-center justify-end padding-x-xxlarge padding-top-medium padding-bottom-xxlarge'>
        <Button
          type='button'
          size='Small'
          variant='Emphasis'
          isLoading={isRefreshing}
          isDisabled={isRefreshing}
          onClick={handleRefresh}>
          <Translate namespace={PublishingNamespace} translationKey='Action.Refresh' />
        </Button>
      </footer>
    </main>
  );
};

export default LoadError;
