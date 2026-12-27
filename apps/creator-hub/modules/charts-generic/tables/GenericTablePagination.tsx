import type { FC } from 'react';
import React, { useCallback } from 'react';
import { Dropdown, IconButton, Menu, MenuItem } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

export const unknownDueToCursorBasedPagination = -1;

const FullTableColumnSpan = 1000;

export type GenericTablePaginationSpec = {
  page: number;
  total?: number;
  pageSize: number;
  pageSizeOptions: number[];
  setPageSize: (newPageSize: number) => void;
  onNextPage: () => void;
  onPreviousPage: () => void;
  hasNext: boolean;
  hasPrevious: boolean;
  /** Disables next/previous and the rows-per-page selector (e.g. while a list is loading). */
  disabled?: boolean;
};

export type GenericTablePaginationProps = GenericTablePaginationSpec & {
  /** Use `div` outside a table row. */
  component?: 'div' | 'td';
};

const GenericTablePagination: FC<GenericTablePaginationProps> = ({
  page,
  total,
  pageSize,
  pageSizeOptions,
  setPageSize,
  onNextPage,
  onPreviousPage,
  hasNext,
  hasPrevious,
  component = 'td',
  disabled = false,
}) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const previousPageLabel = tPendingTranslation(
    'Previous page',
    'Accessible label shared across AdaptiveDataTable tables for the previous-page button.',
    translationKey('Action.PreviousPage', TranslationNamespace.Table),
  );
  const nextPageLabel = tPendingTranslation(
    'Next page',
    'Accessible label shared across AdaptiveDataTable tables for the next-page button.',
    translationKey('Action.NextPage', TranslationNamespace.Table),
  );
  const onPageSizeChange = useCallback(
    (value: string) => {
      const rowsPerPage = Number(value);
      if (!disabled && pageSizeOptions.includes(rowsPerPage)) {
        setPageSize(rowsPerPage);
      }
    },
    [disabled, pageSizeOptions, setPageSize],
  );
  const count = total ?? unknownDueToCursorBasedPagination;
  const from = count === 0 ? 0 : page * pageSize + 1;
  const to =
    count === unknownDueToCursorBasedPagination
      ? (page + 1) * pageSize
      : Math.min((page + 1) * pageSize, count);
  const rangeLabel =
    count === unknownDueToCursorBasedPagination
      ? `${from}-${to}`
      : translate(translationKey('Label.PageRange', TranslationNamespace.Table), {
          pageRange: `${from}-${to}`,
          totalPageCount: `${count}`,
        });
  const rowsPerPageLabel = translate(
    translationKey('Label.RowsPerPage', TranslationNamespace.Table),
  );
  const pagination = (
    <div className='flex items-center justify-end' data-testid='tablePagination'>
      <div className='flex items-center gap-xlarge padding-x-medium padding-y-small text-body-medium content-default'>
        {pageSizeOptions.length > 1 && (
          <div className='flex items-center gap-small'>
            <span>{rowsPerPageLabel}</span>
            <Dropdown
              ariaLabel={rowsPerPageLabel}
              size='XSmall'
              className='min-width-1600'
              value={`${pageSize}`}
              placeholder={rowsPerPageLabel}
              isDisabled={disabled}
              onValueChange={onPageSizeChange}>
              <Menu>
                {pageSizeOptions.map((option) => (
                  <MenuItem key={option} value={`${option}`} title={`${option}`} />
                ))}
              </Menu>
            </Dropdown>
          </div>
        )}
        <span>{rangeLabel}</span>
      </div>
      <div className='flex gap-small'>
        <IconButton
          ariaLabel={previousPageLabel}
          icon='icon-filled-chevron-large-left'
          variant='Utility'
          size='Small'
          isDisabled={disabled || !hasPrevious}
          onClick={onPreviousPage}
        />
        <IconButton
          ariaLabel={nextPageLabel}
          icon='icon-filled-chevron-large-right'
          variant='Utility'
          size='Small'
          isDisabled={disabled || !hasNext}
          onClick={onNextPage}
        />
      </div>
    </div>
  );
  return component === 'td' ? (
    <td colSpan={FullTableColumnSpan} className='stroke-none padding-none'>
      {pagination}
    </td>
  ) : (
    pagination
  );
};

export default withNamespaceSwitchedTranslation(GenericTablePagination, [
  TranslationNamespace.Table,
]);
