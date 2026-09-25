/* oxlint-disable jsx-a11y/prefer-tag-over-role -- TableRow renders a tr; keyboard handling supplies button behavior. */
/* oxlint-disable react/forbid-elements -- Foundation has no control matching the original compact page-size trigger. */
import { type FC, type KeyboardEvent, useMemo, useState } from 'react';
import { VirtualTransactionStatus } from '@rbx/client-transaction-history-api/v1';
import type { TTailwindIconClass } from '@rbx/foundation-tailwind/classes';
import {
  Avatar,
  Badge,
  Icon,
  IconButton,
  Link,
  Media,
  Menu,
  MenuItem,
  MenuSection,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  VisuallyHidden,
} from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { formatDate, formatTime } from '@modules/miscellaneous/utils/dateUtils';
import useTransactionThumbnails from '../../hooks/useTransactionThumbnails';
import useVirtualTransactionLabels from '../../hooks/useVirtualTransactionLabels';
import type { TransactionSourceKind, VirtualTransaction } from '../../types';
import { formatFixedPointWholeNumber, formatWholeNumber } from '../../utils/fixedPointFormatting';
import {
  getSourceThumbnailTarget,
  getTransactionThumbnailUrl,
  isProductThumbnailTarget,
} from '../../utils/transactionThumbnails';

const SourceIcons: Record<TransactionSourceKind, TTailwindIconClass> = {
  user: 'icon-regular-circle-person',
  group: 'icon-regular-circle-person',
  experience: 'icon-regular-controller',
  platform: 'icon-filled-robux',
  beneficiary: 'icon-regular-building-bank',
};

const StatusVariants: Record<VirtualTransactionStatus, 'Contrast' | 'Neutral' | 'Alert'> = {
  [VirtualTransactionStatus.Pending]: 'Contrast',
  [VirtualTransactionStatus.Cleared]: 'Neutral',
  [VirtualTransactionStatus.Failed]: 'Alert',
  [VirtualTransactionStatus.Refunded]: 'Neutral',
  [VirtualTransactionStatus.Unknown]: 'Neutral',
};

const PageSizes = [10, 25, 50] as const;
const MaxSkeletonRows = 10;
const SkeletonLineWidths = [
  { date: 96, time: 64, source: 120, type: 100, amount: 56 },
  { date: 88, time: 56, source: 96, type: 124, amount: 48 },
  { date: 100, time: 60, source: 136, type: 88, amount: 64 },
] as const;
const FailedBadgeClass =
  '!content-[var(--ALPHA-Color-AlertStandard-Foreground,#FD7968)] [&>span]:!content-[var(--ALPHA-Color-AlertStandard-Foreground,#FD7968)]';

interface ProductThumbnailProps {
  src?: string;
  alt: string;
}

const ProductThumbnail: FC<ProductThumbnailProps> = ({ src, alt }) => {
  const [failedSrc, setFailedSrc] = useState<string>();
  if (src && failedSrc !== src) {
    return (
      <Media
        src={src}
        alt={alt}
        aspectRatio='1:1'
        containerClassName='size-800 shrink-0 bg-shift-200 radius-small'
        className='size-full'
        onError={() => setFailedSrc(src)}
      />
    );
  }
  return (
    <span className='radius-small bg-shift-200 flex size-800 shrink-0 items-center justify-center'>
      <Icon
        name='icon-regular-tshirt'
        size='Small'
        className='content-default'
        aria-hidden='true'
      />
    </span>
  );
};

const handleRowKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, onActivate: () => void) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    onActivate();
  }
};

export interface VirtualTransactionsTableProps {
  transactions: readonly VirtualTransaction[];
  page: number;
  pageSize: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
  totalCount?: number;
  isLoading?: boolean;
  onPreviousPage: () => void;
  onNextPage: () => void;
  onPageSizeChange: (pageSize: number) => void;
  onTransactionClick: (transaction: VirtualTransaction) => void;
  onRelatedItemClick?: (transaction: VirtualTransaction) => void;
}

const VirtualTransactionsTable: FC<VirtualTransactionsTableProps> = ({
  transactions,
  page,
  pageSize,
  hasPreviousPage,
  hasNextPage,
  totalCount,
  isLoading = false,
  onPreviousPage,
  onNextPage,
  onPageSizeChange,
  onTransactionClick,
  onRelatedItemClick,
}) => {
  const [pageSizeOpen, setPageSizeOpen] = useState(false);
  const { locale } = useLocalization();
  const activeLocale = locale ?? Locale.English;
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { typeLabel, statusLabel } = useVirtualTransactionLabels();
  const thumbnailUrls = useTransactionThumbnails(transactions);
  const columns = useMemo(
    () => [
      {
        key: 'date',
        label: tPendingTranslation(
          'Date issued',
          'Robux transaction table date column',
          translationKey('Table.RobuxDate', TranslationNamespace.Wallet),
        ),
        align: 'start' as const,
      },
      {
        key: 'source',
        label: tPendingTranslation(
          'Source',
          'Robux transaction table source column',
          translationKey('Table.RobuxSource', TranslationNamespace.Wallet),
        ),
        align: 'start' as const,
      },
      {
        key: 'type',
        label: tPendingTranslation(
          'Type',
          'Robux transaction table type column',
          translationKey('Table.RobuxType', TranslationNamespace.Wallet),
        ),
        align: 'start' as const,
      },
      {
        key: 'status',
        label: tPendingTranslation(
          'Status',
          'Robux transaction table status column',
          translationKey('Table.RobuxStatus', TranslationNamespace.Wallet),
        ),
        align: 'start' as const,
      },
      {
        key: 'amount',
        label: tPendingTranslation(
          'Amount',
          'Robux transaction table amount column',
          translationKey('Table.RobuxAmount', TranslationNamespace.Wallet),
        ),
        align: 'end' as const,
      },
    ],
    [tPendingTranslation],
  );
  const rangeStart = (page - 1) * pageSize + 1;
  const rangeEnd = rangeStart + transactions.length - 1;
  const knownTotal = Math.max(totalCount ?? 0, rangeEnd + (hasNextPage ? pageSize : 0));
  const skeletonRowCount = Math.min(pageSize, MaxSkeletonRows);

  return (
    <div
      className='width-full clip stroke-standard stroke-default radius-medium'
      aria-busy={isLoading}>
      {isLoading && (
        <VisuallyHidden role='status'>
          {tPendingTranslation(
            'Loading Robux transactions',
            'Robux transaction search loading label',
            translationKey('Loading.RobuxTransactions', TranslationNamespace.Wallet),
          )}
        </VisuallyHidden>
      )}
      <div className='scroll-x [&>div]:bg-none'>
        <Table size='Medium' variant='Divided' className='min-width-[800px] [table-layout:fixed]'>
          <colgroup>
            <col className='width-[140px]' />
            <col />
            <col />
            <col className='width-[120px]' />
            <col className='width-[120px]' />
          </colgroup>
          <TableHeader>
            <TableRow>
              {columns.map((column) => (
                <TableHeaderCell
                  key={column.key}
                  align={column.align}
                  className='!padding-y-[12px] !padding-x-medium'>
                  <span className='text-label-medium content-emphasis'>{column.label}</span>
                </TableHeaderCell>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody className='[&>tr>td]:!height-2000'>
            {isLoading &&
              Array.from({ length: skeletonRowCount }, (_, index) => {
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
                        <Skeleton variant='Circle' className='size-800 shrink-0' />
                        <Skeleton variant='Text' width={widths.source} height={16} />
                      </span>
                    </TableCell>
                    <TableCell className='!padding-x-medium'>
                      <span className='flex min-width-0 items-center gap-small'>
                        <Skeleton variant='Rectangle' className='size-800 shrink-0 radius-small' />
                        <Skeleton variant='Text' width={widths.type} height={16} />
                      </span>
                    </TableCell>
                    <TableCell className='!padding-x-medium'>
                      <Skeleton
                        variant='Rectangle'
                        width={64}
                        height={24}
                        className='radius-circle'
                      />
                    </TableCell>
                    <TableCell align='end' className='!padding-x-medium'>
                      <span className='flex justify-end'>
                        <Skeleton variant='Text' width={widths.amount} height={16} />
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            {!isLoading &&
              transactions.map((transaction) => (
                <TableRow
                  key={transaction.id}
                  isInteractive
                  isHoverable
                  role='button'
                  tabIndex={0}
                  aria-label={tPendingTranslation(
                    'View Robux transaction {transactionId}',
                    'Accessible Robux transaction row action',
                    translationKey('Aria.ViewRobuxTransaction', TranslationNamespace.Wallet),
                    { transactionId: transaction.id },
                  )}
                  className='cursor-pointer'
                  onClick={() => onTransactionClick(transaction)}
                  onKeyDown={(event) =>
                    handleRowKeyDown(event, () => onTransactionClick(transaction))
                  }>
                  <TableCell className='!padding-x-medium'>
                    <span className='flex flex-col gap-xxsmall'>
                      <span className='text-body-medium content-default'>
                        {formatDate(transaction.issuedAt, activeLocale)}
                      </span>
                      <span className='text-body-small content-muted'>
                        {formatTime(transaction.issuedAt, activeLocale)}
                      </span>
                    </span>
                  </TableCell>
                  <TableCell className='!padding-x-medium'>
                    <span className='flex min-width-0 items-center gap-small'>
                      {transaction.source.kind === 'user' || transaction.source.kind === 'group' ? (
                        <Avatar
                          size='Small'
                          src={getTransactionThumbnailUrl(
                            thumbnailUrls,
                            getSourceThumbnailTarget(transaction.source),
                          )}
                          alt={tPendingTranslation(
                            '{name} avatar',
                            'Accessible source avatar in a Robux transaction row; {name} is the source name',
                            translationKey('Aria.RobuxSourceAvatar', TranslationNamespace.Wallet),
                            { name: transaction.source.displayName },
                          )}
                          icon={SourceIcons[transaction.source.kind]}
                        />
                      ) : (
                        <span className='radius-small bg-shift-200 flex size-800 shrink-0 items-center justify-center'>
                          <Icon
                            name={SourceIcons[transaction.source.kind]}
                            size='Small'
                            className='content-default'
                            aria-hidden='true'
                          />
                        </span>
                      )}
                      <span className='text-title-medium content-emphasis text-truncate-end'>
                        {transaction.source.displayName}
                      </span>
                    </span>
                  </TableCell>
                  <TableCell className='!padding-x-medium'>
                    <span className='flex min-width-0 items-center gap-small'>
                      {(transaction.product !== undefined ||
                        isProductThumbnailTarget(transaction.thumbnail)) && (
                        <ProductThumbnail
                          src={
                            isProductThumbnailTarget(transaction.thumbnail)
                              ? getTransactionThumbnailUrl(thumbnailUrls, transaction.thumbnail)
                              : undefined
                          }
                          alt={tPendingTranslation(
                            '{name} thumbnail',
                            'Accessible product thumbnail in a Robux transaction row; {name} is the product or transaction type',
                            translationKey(
                              'Aria.RobuxProductThumbnail',
                              TranslationNamespace.Wallet,
                            ),
                            {
                              name: transaction.product?.displayName ?? typeLabel(transaction.type),
                            },
                          )}
                        />
                      )}
                      <span className='flex min-width-0 flex-col gap-xxsmall'>
                        <span className='text-body-medium content-default'>
                          {typeLabel(transaction.type)}
                        </span>
                        {transaction.product && (
                          <Link
                            as='button'
                            type='button'
                            variant='Inline'
                            color='Standard'
                            underline='always'
                            onKeyDown={(event) => event.stopPropagation()}
                            onClick={(event) => {
                              event.stopPropagation();
                              (onRelatedItemClick ?? onTransactionClick)(transaction);
                            }}
                            className='text-body-small text-truncate-end self-stretch text-align-x-left [text-underline-offset:auto] [text-underline-position:from-font]'>
                            {transaction.product.displayName}
                          </Link>
                        )}
                      </span>
                    </span>
                  </TableCell>
                  <TableCell className='!padding-x-medium'>
                    <Badge
                      label={statusLabel(transaction.status)}
                      variant={StatusVariants[transaction.status]}
                      size='Small'
                      shape='Pill'
                      className={
                        transaction.status === VirtualTransactionStatus.Failed
                          ? FailedBadgeClass
                          : undefined
                      }
                    />
                  </TableCell>
                  <TableCell align='end' className='!padding-x-medium'>
                    <span className='flex items-center justify-end gap-xsmall text-no-wrap'>
                      <span className='text-body-medium content-emphasis'>
                        {transaction.amount.direction === 'credit' ? '+' : '\u2212'}
                      </span>
                      <Icon
                        name='icon-regular-robux'
                        size='Small'
                        className='content-emphasis'
                        aria-hidden='true'
                      />
                      <span className='text-body-medium content-emphasis'>
                        {formatFixedPointWholeNumber(transaction.amount.magnitude, activeLocale)}
                      </span>
                    </span>
                  </TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </div>
      <div className='flex items-center justify-end gap-large stroke-default padding-x-large padding-y-large [border-top-style:solid] [border-top-width:1px]'>
        <div className='flex items-center gap-small'>
          <span className='text-label-medium content-emphasis'>
            {tPendingTranslation(
              'Show up to',
              'Label before the number of transactions shown per page',
              translationKey('Pagination.ShowUpTo', TranslationNamespace.Wallet),
            )}
          </span>
          <Popover open={pageSizeOpen} onOpenChange={setPageSizeOpen}>
            <PopoverTrigger asChild>
              <button
                type='button'
                aria-label={tPendingTranslation(
                  'Rows per page: {pageSize}',
                  'Accessible Robux table rows per page label',
                  translationKey('Pagination.RobuxRows', TranslationNamespace.Wallet),
                  { pageSize: formatWholeNumber(pageSize, activeLocale) },
                )}
                className='flex height-800 width-[63px] cursor-pointer items-center justify-between bg-action-standard padding-x-medium stroke-none radius-circle focus-visible:outline-focus'>
                <span className='text-label-medium content-emphasis'>
                  {formatWholeNumber(pageSize, activeLocale)}
                </span>
                <Icon
                  name='icon-regular-chevron-small-down'
                  size='Large'
                  className='content-emphasis'
                  aria-hidden='true'
                />
              </button>
            </PopoverTrigger>
            <PopoverContent
              side='bottom'
              align='start'
              sideOffset={4}
              ariaLabel={tPendingTranslation(
                'Page size options',
                'Accessible label for Robux transaction page sizes',
                translationKey('Pagination.RobuxPageSizeOptions', TranslationNamespace.Wallet),
              )}>
              <Menu size='Small'>
                <MenuSection>
                  {PageSizes.map((size) => (
                    <MenuItem
                      key={size}
                      value={String(size)}
                      title={String(size)}
                      onSelect={() => {
                        onPageSizeChange(size);
                        setPageSizeOpen(false);
                      }}
                    />
                  ))}
                </MenuSection>
              </Menu>
            </PopoverContent>
          </Popover>
        </div>
        {isLoading ? (
          <Skeleton variant='Text' width={72} height={16} aria-hidden='true' />
        ) : (
          <span className='text-body-medium content-default'>
            {tPendingTranslation(
              '{rangeStart}-{rangeEnd} of {total}',
              'Robux transaction pagination range',
              translationKey('Pagination.RobuxRange', TranslationNamespace.Wallet),
              {
                rangeStart: formatWholeNumber(rangeStart, activeLocale),
                rangeEnd: formatWholeNumber(rangeEnd, activeLocale),
                total: formatWholeNumber(knownTotal, activeLocale),
              },
            )}
          </span>
        )}
        <div className='flex items-center gap-medium'>
          <IconButton
            variant='Utility'
            size='XSmall'
            icon='icon-regular-chevron-large-left'
            ariaLabel={tPendingTranslation(
              'Previous page',
              'Robux table previous page action',
              translationKey('Pagination.RobuxPrevious', TranslationNamespace.Wallet),
            )}
            isDisabled={isLoading || !hasPreviousPage}
            onClick={onPreviousPage}
          />
          <IconButton
            variant='Utility'
            size='XSmall'
            icon='icon-regular-chevron-large-right'
            ariaLabel={tPendingTranslation(
              'Next page',
              'Robux table next page action',
              translationKey('Pagination.RobuxNext', TranslationNamespace.Wallet),
            )}
            isDisabled={isLoading || !hasNextPage}
            onClick={onNextPage}
          />
        </div>
      </div>
    </div>
  );
};

export default VirtualTransactionsTable;
