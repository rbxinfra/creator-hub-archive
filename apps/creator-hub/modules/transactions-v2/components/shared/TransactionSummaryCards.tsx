import type { FC } from 'react';
import { Icon } from '@rbx/foundation-ui';
import { SummaryValueSkeleton } from './TransactionSkeletons';

export interface TransactionSummaryItem {
  key: string;
  label: string;
  value: string;
  withInfoIcon?: boolean;
}

export interface TransactionSummaryCardsProps {
  items: readonly TransactionSummaryItem[];
  ariaLabel: string;
  isLoading?: boolean;
}

const TransactionSummaryCards: FC<TransactionSummaryCardsProps> = ({
  items,
  ariaLabel,
  isLoading = false,
}) => (
  <section
    className='flex width-full scroll-x gap-large [scrollbar-width:thin]'
    aria-busy={isLoading}
    aria-label={ariaLabel}>
    {items.map((item) => (
      <div
        key={item.key}
        className='flex min-width-[200px] flex-col gap-small bg-shift-200 padding-large radius-medium [flex:1_0_200px]'>
        <div className='flex items-center gap-small'>
          <span className='text-title-medium content-default'>{item.label}</span>
          {item.withInfoIcon && !isLoading && (
            <Icon
              name='icon-regular-circle-i'
              size='Small'
              className='content-muted'
              aria-hidden='true'
            />
          )}
        </div>
        {isLoading ? (
          <SummaryValueSkeleton />
        ) : (
          <span className='text-heading-medium content-emphasis'>{item.value}</span>
        )}
      </div>
    ))}
  </section>
);

export default TransactionSummaryCards;
