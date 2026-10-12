import { memo } from 'react';
import { useTranslation } from '@rbx/intl';
import { TableBody, TableCell, TableHead, TableRow } from '@rbx/ui';
import SortableTableHeader from '@modules/monetization-shared/table-sort/SortableTableHeader';
import type { SortOrder } from '@modules/monetization-shared/table-sort/types';
import TableBase from '@modules/monetization-shared/table-v1/TableBase';
import type { SortableFreeTrialColumn } from '../types';
import { FreeTrialsTableHeaderCheckbox } from './FreeTrialsTableCheckbox';

type Props = {
  sortColumn: SortableFreeTrialColumn | undefined;
  sortOrder: SortOrder;
  onSort: (column: SortableFreeTrialColumn) => void;
};

function FreeTrialsTableBase({
  sortColumn,
  sortOrder,
  onSort,
  children,
}: React.PropsWithChildren<Props>) {
  const { translate } = useTranslation();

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
            activeColumn={sortColumn}
            sortOrder={sortOrder}
            onSort={onSort}
          />

          {/* Temporary column for Creator GA testing */}
          <SortableTableHeader
            column='gamePassId'
            label={translate('Heading.PassID')}
            sx={{ minWidth: '150px' }}
            activeColumn={sortColumn}
            sortOrder={sortOrder}
            onSort={onSort}
          />

          <SortableTableHeader
            column='isTrialEnabled'
            label={translate('Label.FreeTrial')}
            sx={{ minWidth: '170px' }}
            activeColumn={sortColumn}
            sortOrder={sortOrder}
            onSort={onSort}
          />
        </TableRow>
      </TableHead>
      <TableBody>{children}</TableBody>
    </TableBase>
  );
}

export default memo(FreeTrialsTableBase);
