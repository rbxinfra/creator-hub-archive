import type { FC } from 'react';
import { TableCell, TableRow } from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';

const TABLE_WIDTH = 3;

const EarlyTestersFailedToLoadRow: FC = () => {
  const { translate } = useTranslationWithNamespace('CreatorDashboard.Creations');

  return (
    <TableRow>
      <TableCell colSpan={TABLE_WIDTH} align='center' className='padding-y-xxlarge'>
        <span className='text-body-medium content-muted'>
          {translate('Error.FailedToLoadEarlyTesters')}
        </span>
      </TableCell>
    </TableRow>
  );
};

export default EarlyTestersFailedToLoadRow;
