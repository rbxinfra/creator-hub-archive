import { memo } from 'react';
import { useTranslation } from '@rbx/intl';
import { TableBody, TableCell, TableHead, TableRow } from '@rbx/ui';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import SortableTableHeader from '@modules/monetization-shared/table-sort/SortableTableHeader';
import type { SortOrder } from '@modules/monetization-shared/table-sort/types';
import TableBase from '@modules/monetization-shared/table-v1/TableBase';
import type { SortableFreeTrialColumn } from '../types';
import { FreeTrialsTableHeaderCheckbox } from './FreeTrialsTableCheckbox';

type Props = {
  /** Sorting is disabled when omitted */
  onSort?: (column: SortableFreeTrialColumn) => void;
  sortColumn?: SortableFreeTrialColumn;
  sortOrder?: SortOrder;
  showTrialsStarted?: boolean;
  showRevenue?: boolean;
};

function FreeTrialsTableBase({
  sortColumn,
  sortOrder,
  onSort,
  showTrialsStarted = false,
  showRevenue = false,
  children,
}: React.PropsWithChildren<Props>) {
  const { translate, translateWithNamespace } = useTranslation();

  return (
    <TableBase>
      <TableHead>
        <TableRow>
          <TableCell padding='checkbox' align='center' className='padding-x-xlarge padding-y-large'>
            <FreeTrialsTableHeaderCheckbox
              aria-label={translate('Action.SelectAllEligibleProducts')}
            />
          </TableCell>

          <SortableTableHeader
            column='name'
            label={translate('Heading.Name')}
            width='45%'
            sx={{ minWidth: '250px' }}
            disabled={!onSort}
            activeColumn={sortColumn}
            sortOrder={sortOrder}
            onSort={onSort}
          />

          <SortableTableHeader
            column='isTrialEnabled'
            label={translateWithNamespace(TranslationNamespace.ProductTrials, 'Label.FreeTrial')}
            sx={{ minWidth: '170px' }}
            disabled={!onSort}
            activeColumn={sortColumn}
            sortOrder={sortOrder}
            onSort={onSort}
          />

          {showTrialsStarted && (
            <TableCell className='text-label-medium text-no-wrap' sx={{ minWidth: '150px' }}>
              {translateWithNamespace(TranslationNamespace.ProductTrials, 'Label.TrialsStarted')}
            </TableCell>
          )}

          {showRevenue && (
            <TableCell className='text-label-medium text-no-wrap' sx={{ minWidth: '160px' }}>
              {translateWithNamespace(
                TranslationNamespace.ProductTrials,
                'Label.RevenueLast30Days',
              )}
            </TableCell>
          )}
        </TableRow>
      </TableHead>
      <TableBody>{children}</TableBody>
    </TableBase>
  );
}

export default memo(FreeTrialsTableBase);
