import { memo, useRef } from 'react';
import NextLink from 'next/link';
import { Badge } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { ReturnPolicy, Thumbnail2d, ThumbnailTypes } from '@rbx/thumbnails';
import { Avatar, TableCell, TableRow } from '@rbx/ui';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import { PassIdCell } from '@modules/passes/components/PassesTableRow';
import { FROM_SHOP } from '../../constants';
import type { FreeTrialPass } from '../types';
import { FreeTrialsTableRowCheckbox } from './FreeTrialsTableCheckbox';

type Props = {
  universeId: number;
  pass: FreeTrialPass;
};

function FreeTrialsTableRow({ universeId, pass }: Props) {
  const { translate } = useTranslation();

  const passIdCellRef = useRef<HTMLTableCellElement>(null);

  const configureUrl = dashboard.getConfigurePassSalesUrl(universeId, pass.gamePassId);

  return (
    <TableRow hover>
      <TableCell padding='checkbox' align='center' className='padding-xlarge'>
        <FreeTrialsTableRowCheckbox
          pass={pass}
          aria-label={translate('Action.SelectProduct', { productName: pass.name })}
        />
      </TableCell>

      <TableCell className='max-width-0'>
        <NextLink
          href={{ pathname: configureUrl, query: { from: FROM_SHOP } }}
          as={configureUrl}
          className='flex items-center min-width-0 gap-small content-inherit no-underline hover:underline'>
          <Avatar variant='rounded' className='radius-circle' alt={pass.name}>
            <Thumbnail2d
              targetId={pass.gamePassId}
              type={ThumbnailTypes.gamePassIcon}
              returnPolicy={ReturnPolicy.PlaceHolder}
              alt=''
            />
          </Avatar>
          <span className='text-body-medium text-no-wrap text-truncate-end'>{pass.name}</span>
        </NextLink>
      </TableCell>

      {/* Temporary column for Creator GA testing */}
      <TableCell ref={passIdCellRef}>
        <PassIdCell passId={pass.gamePassId} cellRef={passIdCellRef} />
      </TableCell>

      <TableCell>
        <Badge
          label={pass.isTrialEnabled ? translate('Label.Enabled') : translate('Label.Disabled')}
          variant={pass.isTrialEnabled ? 'Neutral' : 'Warning'}
          className='flex justify-center min-width-1600'
        />
      </TableCell>
    </TableRow>
  );
}

export default memo(FreeTrialsTableRow);
