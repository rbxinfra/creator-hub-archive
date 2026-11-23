import React, { type FC } from 'react';
import { Badge } from '@rbx/foundation-ui';
import { labels } from './labels';

/** Marks a value that comes from the package's placeholders rather than a real source. */
export const DemoBadge: FC = () => (
  <Badge label={labels.demo} variant='Warning' size='XSmall' shape='Box' />
);
