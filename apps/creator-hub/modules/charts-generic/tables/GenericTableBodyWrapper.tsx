import type { FC, ReactNode } from 'react';
import React from 'react';
import { ProgressCircle, TableBody, TableCell, TableRow } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKeyWithoutNamespace } from '@modules/analytics-translations/wrapperFunctions';
import { EmptyGrid } from '@modules/miscellaneous/components';
import type { GenericChartState } from '../charts/types/ChartTypes';
import { CompactTableQuery, useTableMediaQuery } from './GenericTableCell.styles';

type GenericTableBodyWrapperProps = GenericChartState & {
  columns?: number; // used to determine colSpan when showing status
  showNoDataMessage?: boolean;
  isV2?: boolean;
  emptyStateTableHeight?: number;
};

// NOTE(shumingxu, 11/08/2023): See https://stackoverflow.com/questions/398734/colspan-all-columns
// Seems like there is no good way of spanning the entire table other than having a number larger
// than the number of columns. This should work unless there is a table with >100 columns.
// We use TableRow with colSpan as opposed to a manual-width-styled element to preserve table styling consistency.
const spanAllColumns = 100;

const GenericTableBodyWrapper: FC<React.PropsWithChildren<GenericTableBodyWrapperProps>> = ({
  children,
  columns = spanAllColumns,
  isDataLoading,
  isUserForbidden,
  isResponseFailed,
  showNoDataMessage,
  isV2,
  emptyStateTableHeight,
}) => {
  const isCompactView = useTableMediaQuery(CompactTableQuery);
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const wrapped = (body: ReactNode) => {
    if (isCompactView && isV2) {
      return (
        <TableBody className='flex flex-row wrap width-full' data-testid='table-container'>
          {body}
        </TableBody>
      );
    }
    // Remaining legacy table parents do not provide Foundation's table context.
    return isV2 ? <TableBody>{body}</TableBody> : <tbody>{body}</tbody>;
  };

  const emptyTable = (body: ReactNode) => {
    if (isCompactView && isV2) {
      return wrapped(<EmptyGrid>{body}</EmptyGrid>);
    }
    const Row = isV2 ? TableRow : 'tr';
    const Cell = isV2 ? TableCell : 'td';
    return wrapped(
      <Row style={{ height: emptyStateTableHeight === 0 ? undefined : emptyStateTableHeight }}>
        <Cell colSpan={columns} className='!padding-large !text-align-y-center'>
          <EmptyGrid>{body}</EmptyGrid>
        </Cell>
      </Row>,
    );
  };

  if (isDataLoading) {
    return emptyTable(
      <ProgressCircle
        size='Large'
        variant='Indeterminate'
        className='!size-1000 [&>svg]:size-1000'
        ariaLabel={tPendingTranslation(
          'Loading',
          'Accessible label for a table loading indicator.',
          translationKeyWithoutNamespace('Label.Loading'),
        )}
        data-testid='loadingIndicator'
      />,
    );
  }
  if (isUserForbidden) {
    return emptyTable(
      <span className='text-body-large'>
        {translate(translationKeyWithoutNamespace('Message.UserHasNoPermission'))}
      </span>,
    );
  }
  if (isResponseFailed) {
    return emptyTable(
      <span className='text-body-large'>
        {translate(translationKeyWithoutNamespace('Message.RequestFailure'))}
      </span>,
    );
  }
  if (showNoDataMessage) {
    return emptyTable(
      <span className='text-body-large'>
        {translate(translationKeyWithoutNamespace('Message.NoDataReturn'))}
      </span>,
    );
  }
  return wrapped(children);
};

export default GenericTableBodyWrapper;
