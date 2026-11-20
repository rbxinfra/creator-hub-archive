import React, { type FC } from 'react';
import { Divider } from '@rbx/foundation-ui';

// Divider sizes itself with an inline `height: 100%`, which needs a definite parent height.
// A stretched flex wrapper (or an explicit height) provides one.
export const VerticalDivider: FC<{ className?: string }> = ({ className = '' }) => (
  <span className={`flex shrink-0 ${className}`}>
    <Divider orientation='vertical' />
  </span>
);
