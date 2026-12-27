import type { FunctionComponent } from 'react';
import React from 'react';
import { UnificationOptInModal } from '@rbx/group-management';
import { withTranslation } from '@rbx/intl';
import { CircularProgress, Grid } from '@rbx/ui';
import { useAuthentication } from '@modules/authentication/providers';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import GroupMembersV2 from '../components/groupMembersV2/GroupMembersV2';
import useCurrentGroup from '../hooks/useCurrentGroup';

const GroupMembersContainer: FunctionComponent<React.PropsWithChildren> = () => {
  const { group, isOwner } = useCurrentGroup();
  const { user } = useAuthentication();
  const groupId = group?.id;

  if (!group) {
    return (
      <Grid container justifyContent='center'>
        <CircularProgress />
      </Grid>
    );
  }

  return (
    <>
      {groupId && user?.id && isOwner && (
        <UnificationOptInModal groupId={groupId} userId={user.id} />
      )}
      <GroupMembersV2 />
    </>
  );
};

export default withTranslation(GroupMembersContainer, [TranslationNamespace.Organization]);
