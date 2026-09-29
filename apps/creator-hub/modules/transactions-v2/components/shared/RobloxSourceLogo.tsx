import type { FC } from 'react';
import { Icon } from '@rbx/foundation-ui';

const RobloxSourceLogo: FC = () => (
  <Icon
    name='icon-filled-tilt'
    className='!size-800 shrink-0 content-emphasis'
    aria-hidden='true'
    data-testid='roblox-source-logo'
  />
);

export default RobloxSourceLogo;
