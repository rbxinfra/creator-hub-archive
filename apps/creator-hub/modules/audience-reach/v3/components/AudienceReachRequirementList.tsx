import type { FC } from 'react';
import { Fragment } from 'react';
import { Divider, List } from '@rbx/foundation-ui';
import type { TAudienceReachRequirementCopy } from '../hooks/useAudienceReachV3Copy';
import type { TAudienceReachRequirementStatus } from '../types/audienceReachV3';
import AudienceReachRequirementRow from './AudienceReachRequirementRow';

type TAudienceReachRequirementListProps = {
  requirements: TAudienceReachRequirementCopy[];
  statusLabels: Record<TAudienceReachRequirementStatus, string>;
};

const STATUS_PRIORITY = {
  Warning: 0,
  Incomplete: 1,
  Complete: 2,
} as const satisfies Record<TAudienceReachRequirementStatus, number>;

const getCompletedInteractionPriority = (requirement: TAudienceReachRequirementCopy): number =>
  requirement.status === 'Complete' && requirement.onSelect === undefined ? 1 : 0;

const AudienceReachRequirementList: FC<TAudienceReachRequirementListProps> = ({
  requirements,
  statusLabels,
}) => {
  // Order warnings before incomplete and completed tasks, then put clickable completed tasks
  // before static ones while preserving the configured order within each priority group.
  const sortedRequirements = requirements
    .map((requirement, originalIndex) => ({ requirement, originalIndex }))
    .sort(
      (left, right) =>
        STATUS_PRIORITY[left.requirement.status] - STATUS_PRIORITY[right.requirement.status] ||
        getCompletedInteractionPriority(left.requirement) -
          getCompletedInteractionPriority(right.requirement) ||
        left.originalIndex - right.originalIndex,
    )
    .map(({ requirement }) => requirement);
  // Disabled rows stay under every row that can still be acted on.
  const orderedRequirements = [
    ...sortedRequirements.filter((requirement) => requirement.isDisabled !== true),
    ...sortedRequirements.filter((requirement) => requirement.isDisabled === true),
  ];

  return (
    // Card's padding can't be removed, so this uses its Standard/Compact surface directly to let
    // the dividers run edge to edge. Dividers use Foundation's Divider (inline border styles)
    // because ListItem's divider class loses to `stroke-none` in some stylesheet orders.
    <div className='flex flex-col width-full clip radius-medium bg-none stroke-standard stroke-default'>
      <List>
        {orderedRequirements.map((requirement, index) => (
          <Fragment key={requirement.id}>
            {index > 0 ? (
              <li aria-hidden className='[list-style:none]'>
                <Divider />
              </li>
            ) : null}
            <AudienceReachRequirementRow
              {...requirement}
              statusLabel={statusLabels[requirement.status]}
            />
          </Fragment>
        ))}
      </List>
    </div>
  );
};

export default AudienceReachRequirementList;
