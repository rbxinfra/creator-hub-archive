import type { FunctionComponent } from 'react';
import React, { memo } from 'react';
import { Badge, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';

// Nudges the success arrow toward the text color, so it reads better on the tinted badge in both
// themes. Badge takes no icon class, so this targets its Foundation icon.
const SuccessArrowClassName =
  '[&_.icon]:content-[color-mix(in_srgb,var(--color-system-success)_80%,var(--color-content-emphasis))]';

export type ComparisonChipProps = {
  isUp: boolean;
  isGood: boolean;
  formattedLabel: string;
  tooltip?: string;
};

const ComparisonChip: FunctionComponent<ComparisonChipProps> = ({
  isGood,
  isUp,
  formattedLabel,
  tooltip,
}) => {
  const badge = (
    <Badge
      label={formattedLabel}
      variant={isGood ? 'Success' : 'Neutral'}
      shape='Box'
      icon={isUp ? 'icon-regular-arrow-large-up' : 'icon-regular-arrow-large-down'}
      className={isGood ? SuccessArrowClassName : undefined}
    />
  );

  if (!tooltip) {
    return badge;
  }

  return (
    <Tooltip title={tooltip} position='right-center'>
      <TooltipTrigger asChild>{badge}</TooltipTrigger>
    </Tooltip>
  );
};

export default memo(ComparisonChip);
