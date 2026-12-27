import React, { useMemo } from 'react';
import { TableHeader, TableRow } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import GenericTableCell from './GenericTableCell';
import { CompactTableQuery, useTableMediaQuery } from './GenericTableCell.styles';
import GenericTableHeaderCell from './GenericTableHeaderCell';
import GenericTableRow from './GenericTableRow';
import { formatFoundationHeaderBackgroundStyle } from './GenericTableV2.styles';
import type { TableColumnConfig } from './types/GenericColumnType';
import { ColumnTypeToAlign, resolveTableColumnTitle } from './types/GenericColumnType';
import type { TableSortOrder } from './types/TableSort';

type TGenericTableHeaderRowsProps<TColumnKey> = {
  columnConfigs: TableColumnConfig<TColumnKey>[];
  order: TableSortOrder | undefined;
  orderBy: TColumnKey | undefined;
  onSort: (key: TColumnKey, sortOrder?: TableSortOrder) => void;
  summaryRowContent?: React.ReactNode[];
  isDataLoading?: boolean;
  reorderableColumnKeys?: readonly TColumnKey[];
  onColumnOrderChange?: (columnKeys: readonly TColumnKey[]) => void;
};

const GenericTableHeaderRows = <TColumnKey extends string | number>({
  columnConfigs,
  order,
  orderBy,
  onSort,
  summaryRowContent,
  isDataLoading,
  reorderableColumnKeys,
  onColumnOrderChange,
}: TGenericTableHeaderRowsProps<TColumnKey>) => {
  const { translate } = useTranslationWrapper(useTranslation());
  const isCompactView = useTableMediaQuery(CompactTableQuery);
  const showSummaryRow = !!summaryRowContent?.length;
  const showHeaderRow = !isCompactView;
  const reorderableColumnKeySet = useMemo(
    () => new Set(reorderableColumnKeys),
    [reorderableColumnKeys],
  );
  const canReorderColumns =
    !isDataLoading && reorderableColumnKeys !== undefined && onColumnOrderChange !== undefined;
  const { filteredSummaryRowContent, filteredColumnConfigs } = useMemo(() => {
    if (!showSummaryRow) {
      return {};
    }

    // filter out empty cells in summary row for compact view so they don't take up space
    const filterdRowContent: React.ReactNode[] = [];
    const filteredConfigs: TableColumnConfig<TColumnKey>[] = [];
    summaryRowContent.forEach((content, colIndex) => {
      const config = columnConfigs[colIndex];
      if (content && !config.hidden) {
        filterdRowContent.push(content);
        filteredConfigs.push(config);
      }
    });

    return {
      filteredSummaryRowContent: isCompactView ? filterdRowContent : summaryRowContent,
      filteredColumnConfigs: isCompactView ? filteredConfigs : columnConfigs,
    };
  }, [columnConfigs, isCompactView, showSummaryRow, summaryRowContent]);

  if (!showHeaderRow && !showSummaryRow) {
    return null;
  }

  return (
    <TableHeader>
      {showHeaderRow && (
        <TableRow>
          {columnConfigs
            .filter((config) => !config.hidden)
            .map((config, index) => (
              <GenericTableHeaderCell
                key={config.columnKey}
                config={config}
                order={order}
                orderBy={orderBy}
                onSort={onSort}
                isDataLoading={isDataLoading}
                isReorderable={canReorderColumns && reorderableColumnKeySet.has(config.columnKey)}
                reorderIndex={index}
              />
            ))}
        </TableRow>
      )}
      {showSummaryRow && (
        <GenericTableRow>
          {filteredSummaryRowContent?.map((content, colIndex) => {
            const config = filteredColumnConfigs[colIndex];
            const title = resolveTableColumnTitle(translate, config.titleKey, config.titleOverride);
            return (
              <GenericTableCell
                align={config.columnAlignment ?? ColumnTypeToAlign[config.columnType]}
                key={config.columnKey}
                data-table-column-key={String(config.columnKey)}
                mobileLabel={colIndex === 0 ? undefined : title}
                style={formatFoundationHeaderBackgroundStyle(config)}>
                {content}
              </GenericTableCell>
            );
          })}
        </GenericTableRow>
      )}
    </TableHeader>
  );
};

export default GenericTableHeaderRows;
