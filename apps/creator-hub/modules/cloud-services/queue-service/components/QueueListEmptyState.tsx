import type { FunctionComponent, ReactElement } from 'react';
import { Icon } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

type QueueListEmptyStateProps = {
  action: ReactElement;
};

const QueueListEmptyState: FunctionComponent<QueueListEmptyStateProps> = ({ action }) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  return (
    <div className='flex flex-col items-center gap-medium padding-y-xxlarge text-align-x-center'>
      <div className='flex items-center justify-center size-2000 radius-medium stroke-standard stroke-default [transform:rotate(-8deg)]'>
        <Icon name='icon-regular-chart-line' size='Large' aria-hidden />
      </div>
      <h2 className='text-heading-small content-emphasis'>
        {tPendingTranslation(
          'Get started with Queues',
          'Get started with Queues',
          translationKey('Heading.QueueServiceEmptyState', TranslationNamespace.CloudServices),
        )}
      </h2>
      <p className='text-body-medium content-default max-width-[480px]'>
        {tPendingTranslation(
          'Build reliable, scalable systems for matchmaking, virtual item distribution, and background tasks. Create a queue in seconds to manage the flow.',
          'Build reliable, scalable systems for matchmaking, virtual item distribution, and background tasks. Create a queue in seconds to manage the flow.',
          translationKey('Description.QueueServiceEmptyState', TranslationNamespace.CloudServices),
        )}
      </p>
      <div className='flex'>{action}</div>
    </div>
  );
};

export default QueueListEmptyState;
