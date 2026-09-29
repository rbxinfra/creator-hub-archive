import type { FC } from 'react';
import { Skeleton, TableCell, TableRow } from '@rbx/foundation-ui';
import { TransactionListRowClassName } from './TransactionDetailsPrimitives';

const MaxSkeletonRows = 10;
const SkeletonLineWidths = [
  { date: 96, time: 64, source: 120, type: 100, amount: 56 },
  { date: 88, time: 56, source: 96, type: 124, amount: 48 },
  { date: 100, time: 60, source: 136, type: 88, amount: 64 },
] as const;

export const SummaryValueSkeleton: FC = () => (
  <Skeleton
    variant='Rectangle'
    width={160}
    height={26}
    className='radius-circle'
    aria-hidden='true'
    data-testid='summary-card-skeleton'
  />
);

export const PaginationRangeSkeleton: FC = () => (
  <Skeleton variant='Text' width={72} height={16} aria-hidden='true' />
);

export interface TransactionTableSkeletonRowsProps {
  pageSize: number;
  variant?: 'virtual' | 'wallet';
}

export const TransactionTableSkeletonRows: FC<TransactionTableSkeletonRowsProps> = ({
  pageSize,
  variant = 'virtual',
}) => (
  <>
    {Array.from({ length: Math.min(pageSize, MaxSkeletonRows) }, (_, index) => {
      const widths = SkeletonLineWidths[index % SkeletonLineWidths.length];
      return (
        <TableRow key={`skeleton-${index}`} aria-hidden='true'>
          <TableCell className='!padding-x-medium'>
            <span className='flex flex-col gap-xsmall'>
              <Skeleton variant='Text' width={widths.date} height={16} />
              <Skeleton variant='Text' width={widths.time} height={12} />
            </span>
          </TableCell>
          <TableCell className='!padding-x-medium'>
            <span className='flex min-width-0 items-center gap-small'>
              <Skeleton
                variant='Circle'
                className='size-800 shrink-0'
                data-testid='source-icon-skeleton'
              />
              <Skeleton variant='Text' width={widths.source} height={16} />
            </span>
          </TableCell>
          <TableCell className='!padding-x-medium'>
            <span className='flex min-width-0 items-center gap-small'>
              {variant === 'virtual' && (
                <Skeleton
                  variant='Rectangle'
                  className='size-800 shrink-0 radius-small'
                  data-testid='type-thumbnail-skeleton'
                />
              )}
              <Skeleton variant='Text' width={widths.type} height={16} />
            </span>
          </TableCell>
          <TableCell className='!padding-x-medium'>
            <Skeleton variant='Rectangle' width={64} height={24} className='radius-circle' />
          </TableCell>
          <TableCell align='end' className='!padding-x-medium'>
            <span className='flex justify-end'>
              <Skeleton variant='Text' width={widths.amount} height={16} />
            </span>
          </TableCell>
        </TableRow>
      );
    })}
  </>
);

/** Placeholder rows for a details sheet transaction list, such as recent transactions or payout sources. */
export const TransactionListSkeletonRows: FC<{ count: number }> = ({ count }) => (
  <div aria-hidden='true' data-testid='transaction-list-skeleton'>
    {Array.from({ length: count }, (_, index) => {
      const widths = SkeletonLineWidths[index % SkeletonLineWidths.length];
      return (
        <div key={index} className={TransactionListRowClassName}>
          <span className='flex flex-col gap-xsmall'>
            <Skeleton variant='Text' width={widths.type} height={16} />
            <Skeleton variant='Text' width={widths.date} height={12} />
          </span>
          <Skeleton variant='Text' width={widths.amount} height={16} />
        </div>
      );
    })}
  </div>
);
