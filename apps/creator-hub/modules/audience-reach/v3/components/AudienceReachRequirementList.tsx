import type { FC } from 'react';
import { Fragment } from 'react';
import { Divider, List } from '@rbx/foundation-ui';
import type { TAudienceReachRequirementCopy } from '../hooks/useAudienceReachV3Copy';
import type { TAudienceReachRequirementStatus } from '../types/audienceReachV3';
import AudienceReachRequirementRow from './AudienceReachRequirementRow';

type TAudienceReachRequirementListProps = {
  requirements: TAudienceReachRequirementCopy[];
  statusLabels: Record<TAudienceReachRequirementStatus, string>;
  unavailableNote?: string;
};

const STATUS_PRIORITY = {
  Warning: 0,
  Incomplete: 1,
  Complete: 2,
} as const satisfies Record<TAudienceReachRequirementStatus, number>;

const getCompletedInteractionPriority = (requirement: TAudienceReachRequirementCopy): number =>
  requirement.status === 'Complete' && requirement.onSelect === undefined ? 1 : 0;

const sortRequirements = (
  requirements: TAudienceReachRequirementCopy[],
): TAudienceReachRequirementCopy[] =>
  requirements
    .map((requirement, originalIndex) => ({ requirement, originalIndex }))
    .sort(
      (left, right) =>
        STATUS_PRIORITY[left.requirement.status] - STATUS_PRIORITY[right.requirement.status] ||
        getCompletedInteractionPriority(left.requirement) -
          getCompletedInteractionPriority(right.requirement) ||
        left.originalIndex - right.originalIndex,
    )
    .map(({ requirement }) => requirement);

type TRequirementCardProps = {
  requirements: TAudienceReachRequirementCopy[];
  statusLabels: Record<TAudienceReachRequirementStatus, string>;
};

// Card's padding can't be removed, so this uses its Standard/Compact surface directly to let
// the dividers run edge to edge. Dividers use Foundation's Divider (inline border styles)
// because ListItem's divider class loses to `stroke-none` in some stylesheet orders.
const RequirementCard: FC<TRequirementCardProps> = ({ requirements, statusLabels }) => (
  <div className='flex flex-col width-full clip radius-medium bg-none stroke-standard stroke-default'>
    <List>
      {requirements.map((requirement, index) => (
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

const AudienceReachRequirementList: FC<TAudienceReachRequirementListProps> = ({
  requirements,
  statusLabels,
  unavailableNote,
}) => {
  // Order warnings before incomplete and completed tasks, then put clickable completed tasks
  // before static ones while preserving the configured order within each priority group.
  const sortedRequirements = sortRequirements(requirements);
  // Disabled 18+ rows sit in their own section under every row that can still be acted on.
  const availableRequirements = sortedRequirements.filter(
    (requirement) => requirement.isDisabled !== true,
  );
  const unavailableRequirements = sortedRequirements.filter(
    (requirement) => requirement.isDisabled === true,
  );

  return (
    <div className='flex flex-col gap-large'>
      {availableRequirements.length > 0 ? (
        <RequirementCard requirements={availableRequirements} statusLabels={statusLabels} />
      ) : null}
      {unavailableRequirements.length > 0 ? (
        <div className='flex flex-col gap-xsmall'>
          <RequirementCard requirements={unavailableRequirements} statusLabels={statusLabels} />
          {unavailableNote !== undefined ? (
            <p className='text-body-small content-muted margin-none'>
              <span aria-hidden>* </span>
              {unavailableNote}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};

export default AudienceReachRequirementList;
