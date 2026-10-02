import React, { useCallback, useState, type FunctionComponent } from 'react';
import { Button, Icon } from '@rbx/foundation-ui';
import { Translate } from '@rbx/intl';
import type { TPublishingStatusSectionError } from '../contexts/PublishingDataContext';

type TPublishingStatusSectionErrorProps = {
  variant: TPublishingStatusSectionError;
  onRefresh?: () => Promise<void>;
};

const PublishingNamespace = 'CreatorDashboard.Publishing';
const ErrorNamespace = 'CreatorDashboard.Error';

const PublishingStatusSectionError: FunctionComponent<TPublishingStatusSectionErrorProps> = ({
  variant,
  onRefresh,
}) => {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const handleRefresh = useCallback(() => {
    if (onRefresh === undefined) {
      return;
    }
    setIsRefreshing(true);
    void onRefresh().finally(() => setIsRefreshing(false));
  }, [onRefresh]);

  return (
    <div className='flex flex-col items-center justify-center gap-xxsmall padding-x-xxlarge padding-y-xxlarge text-align-x-center'>
      <Icon
        size='XXLarge'
        name={
          variant === 'forbidden' ? 'icon-regular-lock-closed' : 'icon-regular-triangle-exclamation'
        }
        className='height-1800 width-1800'
      />
      <h2 className='margin-none text-title-large content-emphasis'>
        <Translate
          namespace={variant === 'forbidden' ? ErrorNamespace : PublishingNamespace}
          translationKey={
            variant === 'forbidden' ? 'Description.AccessDenied' : 'Heading.TroubleLoading'
          }
        />
      </h2>
      <p className='margin-none text-body-medium content-muted'>
        <Translate
          namespace={variant === 'forbidden' ? ErrorNamespace : PublishingNamespace}
          translationKey={
            variant === 'forbidden' ? 'Label.AccessDenied' : 'Description.RefreshToTryAgain'
          }
        />
      </p>
      {variant === 'load' && onRefresh !== undefined ? (
        <Button
          type='button'
          size='Small'
          variant='Emphasis'
          isLoading={isRefreshing}
          isDisabled={isRefreshing}
          onClick={handleRefresh}>
          <Translate namespace={PublishingNamespace} translationKey='Action.Refresh' />
        </Button>
      ) : null}
    </div>
  );
};

export default PublishingStatusSectionError;
