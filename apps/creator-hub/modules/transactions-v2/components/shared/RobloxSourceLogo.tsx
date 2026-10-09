import type { FC } from 'react';
import { Icon } from '@rbx/foundation-ui';

const RobloxSourceLogo: FC<{ sizeClassName?: string }> = ({ sizeClassName = '!size-800' }) => (
  <Icon
    name='icon-filled-tilt'
    className={`${sizeClassName} shrink-0 content-emphasis`}
    aria-hidden='true'
    data-testid='roblox-source-logo'
  />
);

export default RobloxSourceLogo;
