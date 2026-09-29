import type { FC } from 'react';
import { useCallback, useState } from 'react';
import InviteDialog from '@rbx/creator-publishing/Invite';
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
import { useEarlyTesterProfiles, usePlaytesters } from '../hooks/useEarlyTesters';
import useExperienceOwnerId from '../hooks/useExperienceOwnerId';
import EarlyTesterRow from './EarlyTesterRow';
import EarlyTestersEmptyStateRow from './EarlyTestersEmptyStateRow';
import EarlyTestersFailedToLoadRow from './EarlyTestersFailedToLoadRow';
import EarlyTesterSkeletonRow from './EarlyTesterSkeletonRow';

type EarlyTestersTableProps = {
  universeId: number;
  pendingRemovalIds: ReadonlySet<number>;
  onRemoveEarlyTester: (userId: number, displayName: string) => void;
  isSaving: boolean;
};

const MAX_EARLY_TESTERS = 10;
const noop = () => {};

const EarlyTestersTable: FC<EarlyTestersTableProps> = ({
  universeId,
  pendingRemovalIds,
  onRemoveEarlyTester,
  isSaving,
}) => {
  const { translate } = useTranslationWithNamespace('CreatorDashboard.Creations');
  const {
    playtesterIds,
    isLoading: isPlaytestersLoading,
    error: playtestersError,
    refetch,
  } = usePlaytesters(universeId);
  const {
    data: profiles,
    isLoading: isProfilesLoading,
    error: profilesError,
  } = useEarlyTesterProfiles(playtesterIds);
  const ownerUserId = useExperienceOwnerId();
  const [isInviteOpen, setIsInviteOpen] = useState(false);

  const openInvite = useCallback(() => setIsInviteOpen(true), []);
  const closeInvite = useCallback(() => setIsInviteOpen(false), []);
  const handleShareComplete = useCallback(
    (status: string) => {
      void refetch();
      if (status === 'success') {
        setIsInviteOpen(false);
      }
    },
    [refetch],
  );

  const isLoading = isPlaytestersLoading || (playtesterIds.length > 0 && isProfilesLoading);

  const serverCount = playtesterIds.length;
  const visibleProfiles = profiles.filter((profile) => !pendingRemovalIds.has(profile.id));

  // When we make a mutation that would put the table in a loading state, the number of loading skeletons
  // is the same as the previous size of the table to reduce layout shift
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
      {
        // This class removes the grey BG from the table to match the design spec
      }
      <div className='[&>div]:bg-none'>
        <Table variant='Framed'>
          <TableHeader>
            <TableRow isInteractive isHoverable onClick={openInvite}>
              <TableHeaderCell colSpan={2} className='width-full'>
                <label className='content-emphasis text-title-medium'>
                  {translate('Action.AddFriends')}
                </label>
              </TableHeaderCell>
              <TableHeaderCell>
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
            ) : visibleProfiles.length === 0 ? (
              <EarlyTestersEmptyStateRow />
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
      {ownerUserId !== undefined && (
        <InviteDialog
          open={isInviteOpen}
          onOpenChange={setIsInviteOpen}
          hasCloseAffordance
          universeId={universeId}
          userId={ownerUserId}
          onCancel={closeInvite}
          onShareStart={noop}
          onShareComplete={handleShareComplete}
        />
      )}
    </>
  );
};

export default EarlyTestersTable;
