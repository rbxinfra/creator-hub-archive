import type { FC } from 'react';
import {
  Badge,
  Icon,
  Table,
  TableBody,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import { useEarlyTesterProfiles } from '../hooks/useEarlyTesters';
import EarlyTesterRow from './EarlyTesterRow';
import EarlyTestersFailedToLoadRow from './EarlyTestersFailedToLoadRow';
import EarlyTesterSkeletonRow from './EarlyTesterSkeletonRow';

type EarlyTestersTableProps = {
  playtesterIds: number[];
  playtestersError: Error | null;
  pendingRemovalIds: ReadonlySet<number>;
  onRemoveEarlyTester: (userId: number, displayName: string) => void;
  onOpenInvite: () => void;
  isSaving: boolean;
};

export const MAX_EARLY_TESTERS = 10;

const EarlyTestersTable: FC<EarlyTestersTableProps> = ({
  playtesterIds,
  playtestersError,
  pendingRemovalIds,
  onRemoveEarlyTester,
  onOpenInvite,
  isSaving,
}) => {
  const { translate } = useTranslationWithNamespace('CreatorDashboard.Creations');
  const {
    data: profiles,
    isLoading: isProfilesLoading,
    error: profilesError,
  } = useEarlyTesterProfiles(playtesterIds);

  const isLoading = playtesterIds.length > 0 && isProfilesLoading;

  const serverCount = playtesterIds.length;
  const visibleProfiles = profiles.filter((profile) => !pendingRemovalIds.has(profile.id));

  const skeletonKeys = Array.from(
    { length: Math.max(serverCount, 1) },
    (_, index) => `early-tester-skeleton-${index}`,
  );

  return (
    <>
      <div className='flex items-center'>
        <div className='grow'>
          <h2 className='text-title-large content-default margin-none padding-bottom-xsmall'>
            {translate('Heading.AddEarlyTesters')}
          </h2>
          <p className='text-body-small content-default margin-none'>
            {translate('Description.AddEarlyTesters', { number: MAX_EARLY_TESTERS.toString() })}
          </p>
        </div>
        <Badge
          label={`${serverCount}/${MAX_EARLY_TESTERS}`}
          variant='Standard'
          shape='Box'
          size='Small'
        />
      </div>
      <div className='[&>div]:bg-none'>
        <Table variant='Framed'>
          <TableHeader>
            <TableRow isInteractive isHoverable onClick={onOpenInvite}>
              <TableHeaderCell colSpan={2} className='width-full'>
                <label className='content-emphasis text-title-medium'>
                  {translate('Action.AddFriends')}
                </label>
              </TableHeaderCell>
              <TableHeaderCell align='center'>
                <Icon
                  name='icon-filled-chevron-large-right'
                  size='Large'
                  className='content-emphasis'
                />
              </TableHeaderCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              skeletonKeys.map((key) => <EarlyTesterSkeletonRow key={key} />)
            ) : playtestersError || profilesError ? (
              <EarlyTestersFailedToLoadRow />
            ) : (
              visibleProfiles.map((profile) => (
                <EarlyTesterRow
                  key={profile.id}
                  profile={profile}
                  onRemove={onRemoveEarlyTester}
                  isDisabled={isSaving}
                />
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </>
  );
};

export default EarlyTestersTable;
