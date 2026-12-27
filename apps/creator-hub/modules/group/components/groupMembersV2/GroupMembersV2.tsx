import type { FunctionComponent } from 'react';
import { useCallback, useMemo, useState } from 'react';
import Router from 'next/router';
import { buildBreadcrumb, buildTitle, HubMeta } from '@rbx/creator-hub-history';
import { ProgressCircle, Alert } from '@rbx/foundation-ui';
import {
  GroupInviteButton as UnifiedGroupInviteButton,
  GroupManagementProvider,
  GroupManagementSurface,
  GroupMembersMenu as UnifiedGroupMembersMenu,
  GroupMembersMenuState,
  GroupMembersTable as UnifiedGroupMembersTable,
} from '@rbx/group-management';
import { useTranslation } from '@rbx/intl';
import { Grid, makeStyles, useSnackbar } from '@rbx/ui';
import { useAuthentication } from '@modules/authentication/providers';
import { toastDurationTime } from '@modules/miscellaneous/common';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import { creatorHub, www } from '@modules/miscellaneous/urls';
import { InviteQueryKey } from '../../constants/groupConstants';
import useCurrentGroup from '../../hooks/useCurrentGroup';
import MaintenanceBanner from '../MaintenanceBanner';

const useStyles = makeStyles()((theme) => ({
  container: {
    gap: 8,
    [theme.breakpoints.down('Large')]: {
      paddingLeft: 12,
      paddingRight: 12,
    },
  },
}));

const GroupMembers: FunctionComponent = () => {
  const { translate } = useTranslation();
  const {
    classes: { container },
  } = useStyles();

  const { group } = useCurrentGroup();
  const { user } = useAuthentication();
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const { enqueue, close } = useSnackbar();
  const groupId = group?.id;

  const [menuState, setMenuState] = useState(GroupMembersMenuState.Members);

  const groupProp = useMemo(() => ({ id: groupId ?? 0 }), [groupId]);
  const userProp = useMemo(() => ({ id: user?.id ?? 0 }), [user?.id]);
  const getUserProfileUrl = useCallback((userId: number) => www.getUserUrl(userId), []);
  const navigateToRole = useCallback(
    (roleId: string) => Router.replace(creatorHub.getGroupRoleUrl(roleId)),
    [],
  );
  const getInvitationLinkUrl = useCallback(
    (organizationId: string) =>
      `https://create.${process.env.robloxSiteDomain}/dashboard/group/members?${InviteQueryKey}=${organizationId}`,
    [],
  );
  const navigationProp = useMemo(
    () => ({ currentRoleId: null, navigateToRole, getUserProfileUrl, getInvitationLinkUrl }),
    [navigateToRole, getUserProfileUrl, getInvitationLinkUrl],
  );
  const showToast = useCallback(
    (message: string, isError?: boolean) => {
      enqueue({
        children: (
          <Alert
            severity={isError ? 'Error' : 'Success'}
            variant='Feedback'
            hasCloseAffordance={false}>
            {message}
          </Alert>
        ),
        anchorOrigin: { vertical: 'top', horizontal: 'center' },
        autoHideDuration: toastDurationTime,
        autoHide: true,
        onClose: close,
      });
    },
    [enqueue, close],
  );

  if (!group) {
    return (
      <Grid container justifyContent='center'>
        <ProgressCircle ariaLabel={translate('Label.Loading')} />
      </Grid>
    );
  }

  return (
    <div className='width-full max-width-[1200px]'>
      <Grid container className={container}>
        <HubMeta
          title={buildTitle(translate('Heading.Members'))}
          breadcrumb={buildBreadcrumb(translate('Label.Group'), translate('Heading.Members'))}
        />
        <MaintenanceBanner />
        <GroupManagementProvider
          surface={GroupManagementSurface.Creator}
          group={groupProp}
          navigation={navigationProp}
          user={userProp}
          showToast={showToast}
          unifiedLogger={unifiedLogger}>
          <UnifiedGroupMembersMenu menuState={menuState} onMenuStateChange={setMenuState} />
          <UnifiedGroupMembersTable
            menuState={menuState}
            toolbarStart={<UnifiedGroupInviteButton variant='Standard' />}
            emptyStateAction={<UnifiedGroupInviteButton />}
          />
        </GroupManagementProvider>
      </Grid>
    </div>
  );
};

export default GroupMembers;
