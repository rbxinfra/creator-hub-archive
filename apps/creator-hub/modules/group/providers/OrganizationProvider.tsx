import type { FunctionComponent, ReactElement } from 'react';
import React, { useEffect, useState, useCallback, useMemo } from 'react';
import Router, { useRouter } from 'next/router';
import { withTranslation } from '@rbx/intl';
import { useAuthentication } from '@modules/authentication/providers';
import type { Organization, Invitation } from '@modules/clients/organizationApi';
import organizationApiClient, { InvitationStatusType } from '@modules/clients/organizationApi';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useAppBreadcrumbsData from '@modules/navigation/layout/hooks/useAppBreadcrumbsData';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import AcceptInviteDialog from '../components/AcceptInviteDialog';
import InviteActionedDialog from '../components/InviteActionedDialog';
import { InviteQueryKey } from '../constants/groupConstants';
import OrganizationContext from './OrganizationContext';

const OrganizationProvider: FunctionComponent<{ children?: ReactElement }> = ({ children }) => {
  const router = useRouter();
  const { user } = useAuthentication();
  const currentGroup = useCurrentGroup();
  const { currentItemGroupId } = useAppBreadcrumbsData();

  const [organization, setOrganization] = useState<Organization | undefined | null>();
  const [invitation, setInvitation] = useState<Invitation | undefined | null>();
  const [isOrganizationRefreshRequired, setIsOrganizationRefreshRequired] =
    useState<boolean>(false);
  const [isOrganizationLoading, setIsOrganizationLoading] = useState<boolean>(false);
  const [invitationAccepted, setInvitationAccepted] = useState<boolean>();
  const [isActionDialogOpen, setIsActionDialogOpen] = useState<boolean>(false);

  const userId = user?.id;
  const currentGroupId = useMemo(() => {
    return currentGroup?.id ?? currentItemGroupId;
  }, [currentGroup, currentItemGroupId]);
  const invitationOrganizationId = router.query[InviteQueryKey];
  const isRouterReady = router.isReady;

  const redirectToDashboard = useCallback(() => {
    void Router.push(`https://create.${process.env.robloxSiteDomain}/dashboard/creations`);
  }, []);

  const getInvitation = useCallback(
    async (organizationId: string) => {
      if (!userId) {
        setInvitation(null);
        return;
      }

      try {
        const invitationResponse =
          await organizationApiClient.userClient.getUserInvitationByOrganization(
            organizationId,
            userId.toString(),
          );

        setInvitation(invitationResponse);
      } catch {
        setInvitation(null);
        redirectToDashboard();
      }
    },
    [userId, redirectToDashboard],
  );

  const getOrganization = useCallback(async () => {
    if (!isRouterReady) {
      return;
    }

    setIsOrganizationLoading(true);

    try {
      // Invite links take precedence over any group cached from a previous session.
      if (typeof invitationOrganizationId === 'string') {
        await getInvitation(invitationOrganizationId);
        return;
      }

      if (!currentGroupId) {
        setOrganization(null);
        return;
      }

      // User is authorized as group, no need to fetch invitation
      setInvitation(null);

      if (currentGroupId) {
        const organizationResponse = await organizationApiClient.organizationClient.getOrganization(
          currentGroupId.toString(),
        );

        // User authorized as group, set organization
        setOrganization(organizationResponse);
      } else {
        setOrganization(undefined);
      }

      setIsOrganizationRefreshRequired(false);
    } catch {
      setOrganization(null);
      setInvitation(null);
    } finally {
      setIsOrganizationLoading(false);
    }
  }, [currentGroupId, getInvitation, invitationOrganizationId, isRouterReady]);

  const refreshOrganization = useCallback(() => {
    setIsOrganizationRefreshRequired(true);
    void getOrganization();
  }, [getOrganization]);

  const memoizedValue = useMemo(() => {
    return {
      organization,
      refreshOrganization,
      isOrganizationRefreshRequired,
      isOrganizationLoading,
    };
  }, [organization, refreshOrganization, isOrganizationRefreshRequired, isOrganizationLoading]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- a fetch, not derived state: it sets the loading state as the request starts; moving the organization fetch to react-query would remove the effect
    void getOrganization();
  }, [getOrganization]);

  return (
    <OrganizationContext.Provider value={memoizedValue}>
      <>
        {children}

        {invitation && (
          <>
            <AcceptInviteDialog
              open={
                invitation.invitationStatusType === InvitationStatusType.Open &&
                invitationAccepted === undefined
              }
              onClose={(accepted) => {
                if (accepted === true) {
                  // Dialog closed with accept action
                  setInvitationAccepted(true);
                  setIsActionDialogOpen(true);
                } else if (accepted === false) {
                  // Dialog closed with decline action
                  setInvitationAccepted(false);
                  setIsActionDialogOpen(true);
                } else {
                  redirectToDashboard();
                  setInvitation(null);
                }
              }}
              invitation={invitation}
            />
            <InviteActionedDialog
              open={isActionDialogOpen}
              onClose={() => {
                setIsActionDialogOpen(false);

                if (invitationAccepted === true) {
                  refreshOrganization();
                }

                redirectToDashboard();
              }}
              invitation={invitation}
              accepted={invitationAccepted === true}
            />
          </>
        )}
      </>
    </OrganizationContext.Provider>
  );
};

export default withTranslation(OrganizationProvider, [TranslationNamespace.Organization]);
