/* oxlint-disable jsx-a11y/prefer-tag-over-role -- TableRow renders a tr; keyboard handling supplies button behavior. */
/* oxlint-disable react/forbid-elements -- Foundation has no control matching the original compact page-size trigger. */
import { type FC, type KeyboardEvent, type ReactNode, useMemo, useState } from 'react';
import NextLink from 'next/link';
import { FiatTransactionStatus } from '@rbx/client-transaction-history-api/v1';
import type { TTailwindIconClass } from '@rbx/foundation-tailwind/classes';
import {
  Badge,
  Icon,
  IconButton,
  Link,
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
import useWalletTransactionLabels from '../../hooks/useWalletTransactionLabels';
import type { FiatTransaction, TransactionSourceKind } from '../../types';
import { formatFixedPointCurrency, formatWholeNumber } from '../../utils/fixedPointFormatting';
import { getPaginationTotal } from '../../utils/paginationTotal';
import {
  PaginationRangeSkeleton,
  TransactionTableSkeletonRows,
} from '../shared/TransactionSkeletons';

const SourceIcons: Record<TransactionSourceKind, TTailwindIconClass> = {
  user: 'icon-regular-circle-person',
  group: 'icon-regular-circle-person',
  experience: 'icon-regular-controller',
  platform: 'icon-filled-robux',
  beneficiary: 'icon-regular-building-bank',
};

const StatusVariants: Record<FiatTransactionStatus, 'Contrast' | 'Neutral' | 'Alert'> = {
  [FiatTransactionStatus.Pending]: 'Contrast',
  [FiatTransactionStatus.Paid]: 'Neutral',
  [FiatTransactionStatus.Failed]: 'Alert',
  [FiatTransactionStatus.Refunded]: 'Neutral',
  [FiatTransactionStatus.Unknown]: 'Neutral',
};

const PageSizes = [10, 25, 50] as const;
const FailedBadgeClass =
  '!content-[var(--ALPHA-Color-AlertStandard-Foreground,#FD7968)] [&>span]:!content-[var(--ALPHA-Color-AlertStandard-Foreground,#FD7968)]';

const handleRowKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, onActivate: () => void) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    onActivate();
  }
};

export interface WalletTransactionsTableProps {
  transactions: readonly FiatTransaction[];
  page?: number;
  pageSize?: number;
  hasNextPage?: boolean;
  totalCount?: number;
  isLoading?: boolean;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  getRelatedVirtualHref?: (transaction: FiatTransaction) => string;
  onRelatedVirtualClick?: (transaction: FiatTransaction) => void;
  onTransactionClick?: (transaction: FiatTransaction) => void;
  footer?: ReactNode;
}

const WalletTransactionsTable: FC<WalletTransactionsTableProps> = ({
  transactions,
  page = 1,
  pageSize = 10,
  hasNextPage = false,
  totalCount,
  isLoading = false,
  onPageChange,
  onPageSizeChange,
  getRelatedVirtualHref,
  onRelatedVirtualClick,
  onTransactionClick,
  footer,
}) => {
  const [pageSizeOpen, setPageSizeOpen] = useState(false);
  const { locale } = useLocalization();
  const activeLocale = locale ?? Locale.English;
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { movementLabel, relatedRobuxLabel, statusLabel } = useWalletTransactionLabels();
  const columns = useMemo(
    () => [
      {
        key: 'date',
        label: tPendingTranslation(
          'Date issued',
          'Wallet transaction table date column',
          translationKey('Table.DateIssued', TranslationNamespace.Wallet),
        ),
        align: 'start' as const,
      },
      {
        key: 'source',
        label: tPendingTranslation(
          'Source',
          'Wallet transaction table source column',
          translationKey('Table.Source', TranslationNamespace.Wallet),
        ),
        align: 'start' as const,
      },
      {
        key: 'type',
        label: tPendingTranslation(
          'Type',
          'Wallet transaction table type column',
          translationKey('Table.Type', TranslationNamespace.Wallet),
        ),
        align: 'start' as const,
      },
      {
        key: 'status',
        label: tPendingTranslation(
          'Status',
          'Wallet transaction table status column',
          translationKey('Table.Status', TranslationNamespace.Wallet),
        ),
        align: 'start' as const,
      },
      {
        key: 'amount',
        label: tPendingTranslation(
          'Amount',
          'Wallet transaction table amount column',
          translationKey('Table.Amount', TranslationNamespace.Wallet),
        ),
        align: 'end' as const,
      },
    ],
    [tPendingTranslation],
  );
  const rangeStart = (page - 1) * pageSize + 1;
  const rangeEnd = rangeStart + transactions.length - 1;
  const knownTotal = getPaginationTotal({ rangeEnd, pageSize, hasNextPage, totalCount });
  const lastKnownPage = page + (hasNextPage ? 1 : 0);

  return (
    <div
      className='width-full clip stroke-standard stroke-default radius-medium'
      aria-busy={isLoading}>
      {isLoading && (
        <VisuallyHidden role='status'>
          {tPendingTranslation(
            'Loading wallet transactions',
            'Wallet transaction search loading label',
            translationKey('Loading.Transactions', TranslationNamespace.Wallet),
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
            {isLoading && <TransactionTableSkeletonRows pageSize={pageSize} variant='wallet' />}
            {!isLoading &&
              transactions.map((transaction) => (
                <TableRow
                  key={transaction.id}
                  isInteractive={onTransactionClick !== undefined}
                  isHoverable={onTransactionClick !== undefined}
                  role={onTransactionClick ? 'button' : undefined}
                  tabIndex={onTransactionClick ? 0 : undefined}
                  aria-label={
                    onTransactionClick
                      ? tPendingTranslation(
                          'View transaction {transactionId}',
                          'Accessible wallet transaction row action',
                          translationKey('Aria.ViewTransaction', TranslationNamespace.Wallet),
                          { transactionId: transaction.id },
                        )
                      : undefined
                  }
                  className={onTransactionClick ? 'cursor-pointer' : undefined}
                  onClick={onTransactionClick ? () => onTransactionClick(transaction) : undefined}
                  onKeyDown={
                    onTransactionClick
                      ? (event) => handleRowKeyDown(event, () => onTransactionClick(transaction))
                      : undefined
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
                      <span
                        className={`${transaction.source.kind === 'user' ? 'radius-circle' : 'radius-small'} flex size-600 shrink-0 items-center justify-center bg-shift-200`}>
                        <Icon
                          name={SourceIcons[transaction.source.kind]}
                          size='Small'
                          className='content-default'
                          aria-hidden='true'
                        />
                      </span>
                      {transaction.source.displayNamePending ? (
                        <>
                          <Skeleton
                            variant='Text'
                            width={96}
                            height={16}
                            aria-hidden='true'
                            data-testid='beneficiary-name-skeleton'
                          />
                          <VisuallyHidden>{transaction.source.displayName}</VisuallyHidden>
                        </>
                      ) : (
                        <span className='text-title-medium content-emphasis text-truncate-end'>
                          {transaction.source.displayName}
                        </span>
                      )}
                    </span>
                  </TableCell>
                  <TableCell className='!padding-x-medium'>
                    <span className='flex min-width-0 flex-col gap-xxsmall'>
                      <span className='text-body-medium content-default'>
                        {movementLabel(transaction.movementType)}
                      </span>
                      {(transaction.relatedVirtualTransactionCount ?? 0) > 0 &&
                        (getRelatedVirtualHref ? (
                          <Link
                            asChild
                            variant='Inline'
                            color='Standard'
                            underline='always'
                            className='text-body-small text-truncate-end self-start max-width-full [text-underline-offset:auto] [text-underline-position:from-font]'>
                            <NextLink
                              href={getRelatedVirtualHref(transaction)}
                              onClick={(event) => event.stopPropagation()}
                              onKeyDown={(event) => event.stopPropagation()}>
                              {relatedRobuxLabel(transaction.relatedVirtualTransactionCount ?? 0)}
                            </NextLink>
                          </Link>
                        ) : (
                          <Link
                            as='button'
                            type='button'
                            variant='Inline'
                            color='Standard'
                            underline='always'
                            onKeyDown={(event) => event.stopPropagation()}
                            onClick={(event) => {
                              event.stopPropagation();
                              onRelatedVirtualClick?.(transaction);
                            }}
                            className='text-body-small text-truncate-end self-start max-width-full [text-underline-offset:auto] [text-underline-position:from-font]'>
                            {relatedRobuxLabel(transaction.relatedVirtualTransactionCount ?? 0)}
                          </Link>
                        ))}
                    </span>
                  </TableCell>
                  <TableCell className='!padding-x-medium'>
                    <Badge
                      label={statusLabel(transaction.status)}
                      variant={StatusVariants[transaction.status]}
                      size='Small'
                      shape='Pill'
                      className={
                        transaction.status === FiatTransactionStatus.Failed
                          ? FailedBadgeClass
                          : undefined
                      }
                    />
                  </TableCell>
                  <TableCell align='end' className='!padding-x-medium'>
                    <span className='text-body-medium content-emphasis text-no-wrap'>
                      {formatFixedPointCurrency(transaction.amount, activeLocale)}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </div>
      {footer ?? (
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
                    'Accessible wallet table rows per page label',
                    translationKey('Pagination.RowsPerPage', TranslationNamespace.Wallet),
                    { pageSize: formatWholeNumber(pageSize, activeLocale) },
                  )}
                  className='flex height-800 width-[63px] cursor-pointer items-center justify-between bg-action-standard padding-x-medium stroke-none radius-circle focus-visible:outline-focus'>
                  <span className='text-label-medium content-emphasis'>{pageSize}</span>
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
                  'Accessible label for wallet transaction page sizes',
                  translationKey('Pagination.PageSizeOptions', TranslationNamespace.Wallet),
                )}>
                <Menu size='Small'>
                  <MenuSection>
                    {PageSizes.map((size) => (
                      <MenuItem
                        key={size}
                        value={String(size)}
                        title={String(size)}
                        onSelect={() => {
                          onPageSizeChange?.(size);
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
            <PaginationRangeSkeleton />
          ) : (
            <span className='text-body-medium content-default'>
              {tPendingTranslation(
                '{rangeStart}-{rangeEnd} of {total}',
                'Wallet transaction pagination range',
                translationKey('Pagination.Range', TranslationNamespace.Wallet),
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
              icon='icon-regular-chevron-large-left-to-line'
              ariaLabel={tPendingTranslation(
                'First page',
                'Wallet transaction first page action',
                translationKey('Pagination.First', TranslationNamespace.Wallet),
              )}
              isDisabled={isLoading || page <= 1}
              onClick={() => onPageChange?.(1)}
            />
            <IconButton
              variant='Utility'
              size='XSmall'
              icon='icon-regular-chevron-large-left'
              ariaLabel={tPendingTranslation(
                'Previous page',
                'Wallet table previous page action',
                translationKey('Pagination.Previous', TranslationNamespace.Wallet),
              )}
              isDisabled={isLoading || page <= 1}
              onClick={() => onPageChange?.(page - 1)}
            />
            <IconButton
              variant='Utility'
              size='XSmall'
              icon='icon-regular-chevron-large-right'
              ariaLabel={tPendingTranslation(
                'Next page',
                'Wallet table next page action',
                translationKey('Pagination.Next', TranslationNamespace.Wallet),
              )}
              isDisabled={isLoading || !hasNextPage}
              onClick={() => onPageChange?.(page + 1)}
            />
            <IconButton
              variant='Utility'
              size='XSmall'
              icon='icon-regular-chevron-large-right-to-line'
              ariaLabel={tPendingTranslation(
                'Last page',
                'Wallet transaction last known page action',
                translationKey('Pagination.Last', TranslationNamespace.Wallet),
              )}
              isDisabled={isLoading || !hasNextPage}
              onClick={() => onPageChange?.(lastKnownPage)}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default WalletTransactionsTable;
