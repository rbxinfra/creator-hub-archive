import type { FunctionComponent } from 'react';
import { Tooltip, useMediaQuery } from '@rbx/ui';

export const URL_COLUMN_WIDTH_WEIGHT = 30;

type TShareLinkUrlCellProps = {
  url: string;
};

const ShareLinkUrlCell: FunctionComponent<TShareLinkUrlCellProps> = ({ url }) => {
  const isCompactView = useMediaQuery((theme) => theme.breakpoints.down('Medium'));

  return (
    <Tooltip title={url} placement='top' enterTouchDelay={0}>
      <span
        className={isCompactView ? undefined : 'block width-full text-truncate-end text-no-wrap'}>
        {url}
      </span>
    </Tooltip>
  );
};

export default ShareLinkUrlCell;
