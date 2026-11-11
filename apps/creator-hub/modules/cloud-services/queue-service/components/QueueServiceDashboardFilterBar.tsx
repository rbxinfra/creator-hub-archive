import type { FunctionComponent } from 'react';
import { useMemo } from 'react';
import { Dropdown, Menu, MenuItem } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { QueueServiceDashboardFilters } from '../../insights/components/queueServiceChartConfigs';
import { useQueueList } from '../hooks/queueConfigQueries';
import QueueApiErrorBanner from './QueueApiErrorBanner';

// Dropdown values must be non-empty strings, and queue and group names can't contain spaces.
const ALL_VALUE = 'all values';

type QueueServiceDashboardFilterBarProps = {
  universeId: number;
  filters: QueueServiceDashboardFilters;
  onFiltersChange: (filters: QueueServiceDashboardFilters) => void;
};

const withSelectedValue = (options: string[], selected: string | undefined) =>
  selected == null || options.includes(selected) ? options : [selected, ...options];

const QueueServiceDashboardFilterBar: FunctionComponent<QueueServiceDashboardFilterBarProps> = ({
  universeId,
  filters: { queueName, consumerGroup },
  onFiltersChange,
}) => {
  const { translate } = useTranslationWrapper(useTranslation());
  const queueListQuery = useQueueList(universeId);

  const groupsByQueue = useMemo(
    () => new Map((queueListQuery.data ?? []).map((queue) => [queue.name, queue.consumerGroups])),
    [queueListQuery.data],
  );

  const getConsumerGroupOptions = (queue: string | undefined) => {
    const groups =
      queue == null ? [...groupsByQueue.values()].flat() : (groupsByQueue.get(queue) ?? []);
    return [...new Set(groups)].toSorted();
  };

  const queueOptions = withSelectedValue([...groupsByQueue.keys()].toSorted(), queueName);
  const consumerGroupOptions = withSelectedValue(getConsumerGroupOptions(queueName), consumerGroup);

  const handleQueueChange = (value: string) => {
    const nextQueueName = value === ALL_VALUE ? undefined : value;
    const keepsConsumerGroup =
      consumerGroup != null && getConsumerGroupOptions(nextQueueName).includes(consumerGroup);
    onFiltersChange({
      queueName: nextQueueName,
      consumerGroup: keepsConsumerGroup ? consumerGroup : undefined,
    });
  };

  const handleConsumerGroupChange = (value: string) =>
    onFiltersChange({ queueName, consumerGroup: value === ALL_VALUE ? undefined : value });

  const allLabel = translate(translationKey('Label.All', TranslationNamespace.Controls));
  const queueLabel = translate(
    translationKey('Label.Dimension.QueueServiceQueueName', TranslationNamespace.Analytics),
  );
  const consumerGroupLabel = translate(
    translationKey('Label.Dimension.QueueServiceConsumerGroup', TranslationNamespace.Analytics),
  );

  return (
    <div className='flex flex-col gap-medium'>
      {queueListQuery.isError && (
        <QueueApiErrorBanner
          error={queueListQuery.error}
          onRetry={() => queueListQuery.refetch()}
        />
      )}
      <div className='flex flex-col gap-medium small:flex-row'>
        <Dropdown
          className='small:width-[240px]'
          size='Medium'
          label={queueLabel}
          placeholder={allLabel}
          value={queueName ?? ALL_VALUE}
          isDisabled={queueListQuery.isPending}
          onValueChange={handleQueueChange}>
          <Menu>
            <MenuItem value={ALL_VALUE} title={allLabel} />
            {queueOptions.map((name) => (
              <MenuItem key={name} value={name} title={name} />
            ))}
          </Menu>
        </Dropdown>
        <Dropdown
          className='small:width-[240px]'
          size='Medium'
          label={consumerGroupLabel}
          placeholder={allLabel}
          value={consumerGroup ?? ALL_VALUE}
          isDisabled={queueListQuery.isPending}
          onValueChange={handleConsumerGroupChange}>
          <Menu>
            <MenuItem value={ALL_VALUE} title={allLabel} />
            {consumerGroupOptions.map((group) => (
              <MenuItem key={group} value={group} title={group} />
            ))}
          </Menu>
        </Dropdown>
      </div>
    </div>
  );
};

export default QueueServiceDashboardFilterBar;
