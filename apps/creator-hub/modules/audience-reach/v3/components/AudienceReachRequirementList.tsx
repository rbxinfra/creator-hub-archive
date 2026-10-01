import type { FC } from 'react';
import { Card, List } from '@rbx/foundation-ui';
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

  return (
    <Card density='Compact'>
      <List>
        {sortedRequirements.map((requirement, index) => (
          <AudienceReachRequirementRow
            key={requirement.id}
            {...requirement}
            divider={index === sortedRequirements.length - 1 ? 'None' : 'Full'}
            statusLabel={statusLabels[requirement.status]}
          />
        ))}
      </List>
    </Card>
  );
};

export default AudienceReachRequirementList;
