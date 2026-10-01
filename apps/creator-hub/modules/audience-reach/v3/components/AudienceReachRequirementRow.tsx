import type { FC } from 'react';
import {
  ListItem,
  ListItemChevronTrailingAccessory,
  ListItemLeadingIcon,
  VisuallyHidden,
} from '@rbx/foundation-ui';
import type { TAudienceReachRequirementCopy } from '../hooks/useAudienceReachV3Copy';
import type { TAudienceReachRequirementStatus } from '../types/audienceReachV3';

type TAudienceReachRequirementRowProps = TAudienceReachRequirementCopy & {
  divider: 'Full' | 'None';
  statusLabel: string;
};

const ICON_BY_STATUS = {
  Incomplete: 'icon-regular-circle',
  Complete: 'icon-filled-circle-check',
  Warning: 'icon-filled-triangle-exclamation',
} as const satisfies Record<
  TAudienceReachRequirementStatus,
  Parameters<typeof ListItemLeadingIcon>[0]['name']
>;

const ICON_CLASS_BY_STATUS = {
  Incomplete: 'content-muted',
  Complete: 'content-system-success',
  Warning: 'content-system-warning',
} as const satisfies Record<TAudienceReachRequirementStatus, string>;

// ListItem hardcodes title/description colors, so completed rows remap them from the outside.
const COMPLETE_TEXT_CLASS_NAME =
  '[&_.content-emphasis]:content-default [&_.content-default]:content-muted';

const AudienceReachRequirementRow: FC<TAudienceReachRequirementRowProps> = ({
  title,
  description,
  metadata,
  status,
  onSelect,
  divider,
  statusLabel,
}) => (
  <ListItem
    isContained
    size='Large'
    alignment='Top'
    divider={divider}
    title={title}
    metadata={metadata}
    description={description}
    onSelect={onSelect}
    className={status === 'Complete' ? COMPLETE_TEXT_CLASS_NAME : undefined}
    leading={
      <span>
        <ListItemLeadingIcon
          name={ICON_BY_STATUS[status]}
          className={ICON_CLASS_BY_STATUS[status]}
        />
        <VisuallyHidden>{statusLabel}</VisuallyHidden>
      </span>
    }
    trailing={onSelect ? <ListItemChevronTrailingAccessory /> : undefined}
  />
);

export default AudienceReachRequirementRow;
