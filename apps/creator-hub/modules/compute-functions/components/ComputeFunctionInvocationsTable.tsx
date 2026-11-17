import type { FC } from 'react';
import { useMemo } from 'react';
import NextLink from 'next/link';
import {
  Badge,
  Link,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from '@rbx/foundation-ui';
import type { TTableSortDirection } from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import type {
  ComputeFunctionInvocation,
  ComputeFunctionInvocationSort,
  ComputeFunctionInvocationSortField,
} from '../types/ComputeFunctionInvocation';
import { formatInvocationTime } from '../utils/invocationFormatting';

type ComputeFunctionInvocationsTableProps = {
  universeId: number;
  assetId: number;
  invocations: ComputeFunctionInvocation[];
  sort: ComputeFunctionInvocationSort;
  onSort: (field: ComputeFunctionInvocationSortField) => void;
};

const NumberColumnClassName = 'text-no-wrap';
const MonospaceClassName = "text-body-medium [font-family:'Builder_Mono']";
// Stretches the link over its row (the row is `relative`) so the whole row opens the logs.
const StretchedLinkClassName = "after:[content:''] after:absolute after:[inset:0]";

const ComputeFunctionInvocationsTable: FC<ComputeFunctionInvocationsTableProps> = ({
  universeId,
  assetId,
  invocations,
  sort,
  onSort,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { locale: currentLocale } = useLocalization();
  const locale = currentLocale ?? Locale.English;
  const numberFormatter = useMemo(() => new Intl.NumberFormat(locale), [locale]);

  const getSortDirection = (field: ComputeFunctionInvocationSortField): TTableSortDirection => {
    if (sort.field !== field) {
      return 'none';
    }
    return sort.direction === 'asc' ? 'ascending' : 'descending';
  };

  const versionHeader = tPendingTranslation(
    'Version',
    'Column header for the compute function version that ran in an invocation',
    translationKey('Label.InvocationVersion', TranslationNamespace.ComputeFunctions),
  );
  const startedHeader = tPendingTranslation(
    'Started',
    'Column header for when a compute function invocation started',
    translationKey('Label.InvocationStarted', TranslationNamespace.ComputeFunctions),
  );

  return (
    // Scrolls sideways instead of clipping the count columns on narrow or zoomed-in viewports.
    <div className='min-width-0 [overflow-x:auto]'>
      <Table size='Medium' variant='Framed' className='min-width-900'>
        <TableHeader>
          <TableRow>
            <TableHeaderCell>
              {tPendingTranslation(
                'Run ID',
                'Column header for the unique id the runtime assigns to each run of a compute function',
                translationKey('Label.RunId', TranslationNamespace.ComputeFunctions),
              )}
            </TableHeaderCell>
            <TableHeaderCell>
              {tPendingTranslation(
                'Invocation ID',
                'Column header for the id of the compute function invocation a run belongs to; retries share it',
                translationKey('Label.InvocationId', TranslationNamespace.ComputeFunctions),
              )}
            </TableHeaderCell>
            <TableHeaderCell
              sortDirection={getSortDirection('asset_version')}
              onSort={() => onSort('asset_version')}
              sortLabel={tPendingTranslation(
                'Sort by {column}',
                'Accessible label for a button that sorts a table by a column; {column} is the column name',
                translationKey('Action.SortByColumn', TranslationNamespace.ComputeFunctions),
                { column: versionHeader },
              )}>
              {versionHeader}
            </TableHeaderCell>
            <TableHeaderCell
              sortDirection={getSortDirection('start_time')}
              onSort={() => onSort('start_time')}
              sortLabel={tPendingTranslation(
                'Sort by {column}',
                'Accessible label for a button that sorts a table by a column; {column} is the column name',
                translationKey('Action.SortByColumn', TranslationNamespace.ComputeFunctions),
                { column: startedHeader },
              )}>
              {startedHeader}
            </TableHeaderCell>
            <TableHeaderCell align='end'>
              {tPendingTranslation(
                'Logs',
                'Column header for the number of logs a compute function invocation wrote',
                translationKey('Label.LogCount', TranslationNamespace.ComputeFunctions),
              )}
            </TableHeaderCell>
            <TableHeaderCell align='end'>
              {tPendingTranslation(
                'Warnings',
                'Column header for the number of warning logs a compute function invocation wrote',
                translationKey('Label.WarningCount', TranslationNamespace.ComputeFunctions),
              )}
            </TableHeaderCell>
            <TableHeaderCell align='end'>
              {tPendingTranslation(
                'Errors',
                'Column header for the number of error logs a compute function invocation wrote',
                translationKey('Label.ErrorCount', TranslationNamespace.ComputeFunctions),
              )}
            </TableHeaderCell>
          </TableRow>
        </TableHeader>
        <TableBody>
          {invocations.map((invocation) => (
            <TableRow key={invocation.jobId} isHoverable className='relative'>
              <TableCell>
                {/* Stretched over the row so the whole row opens the logs. */}
                <Link asChild color='Standard' underline='hover' isExternal={false}>
                  <NextLink
                    href={dashboard.getComputeFunctionInvocationLogsUrl(
                      universeId,
                      assetId,
                      invocation.jobId,
                    )}
                    className={`${StretchedLinkClassName} ${MonospaceClassName}`}>
                    {invocation.jobId}
                  </NextLink>
                </Link>
              </TableCell>
              <TableCell className={`${MonospaceClassName} text-no-wrap`}>
                {invocation.invocationId}
              </TableCell>
              <TableCell>
                <Badge
                  variant='Neutral'
                  label={tPendingTranslation(
                    'v{version}',
                    'Compact label for a compute function version number; {version} is the number',
                    translationKey('Label.VersionNumber', TranslationNamespace.ComputeFunctions),
                    { version: String(invocation.assetVersion) },
                  )}
                />
              </TableCell>
              <TableCell className='text-no-wrap'>
                {formatInvocationTime(invocation.startTime, locale)}
              </TableCell>
              <TableCell align='end' className={NumberColumnClassName}>
                {numberFormatter.format(invocation.logCount)}
              </TableCell>
              <TableCell align='end' className={NumberColumnClassName}>
                {invocation.warningCount > 0 ? (
                  <Badge
                    variant='Warning'
                    label={numberFormatter.format(invocation.warningCount)}
                  />
                ) : (
                  numberFormatter.format(invocation.warningCount)
                )}
              </TableCell>
              <TableCell align='end' className={NumberColumnClassName}>
                {invocation.errorCount > 0 ? (
                  <Badge variant='Alert' label={numberFormatter.format(invocation.errorCount)} />
                ) : (
                  numberFormatter.format(invocation.errorCount)
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

export default ComputeFunctionInvocationsTable;
