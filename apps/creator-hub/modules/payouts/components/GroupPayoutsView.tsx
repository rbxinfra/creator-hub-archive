import type { FunctionComponent } from 'react';
import { useCallback, useEffect, useState } from 'react';
import type { RobloxGroupsApiPayoutRecipientRequest } from '@rbx/client-groups/v1';
import {
  RobloxGroupsApiPayoutRecipientRequestRecipientTypeEnum,
  RobloxGroupsApiPayoutRequestPayoutTypeEnum,
} from '@rbx/client-groups/v1';
import { StatusCodes } from '@rbx/core';
import { useTranslation } from '@rbx/intl';
import { CircularProgress, Grid, Typography } from '@rbx/ui';
import { useAuthentication } from '@modules/authentication/providers';
import groupsClient from '@modules/clients/groups';
import type { Organization } from '@modules/clients/organizationApi';
import useCurrentGroup from '@modules/group/hooks/useCurrentGroup';
import { logOrganizationsEvent, OrganizationsEventName } from '@modules/group/utils/eventUtils';
import { HttpStatusCodes } from '@modules/miscellaneous/common';
import { ErrorPage } from '@modules/miscellaneous/error';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import type { PayoutsBase } from '../interface/PayoutsFormType';
import PayoutType from '../interface/PayoutType';
import PayoutsDetails from './PayoutsDetails';

export type GroupPayoutsViewProps = {
  organization: Organization;
  disabled?: boolean;
};

const GroupPayoutsView: FunctionComponent<GroupPayoutsViewProps> = ({
  organization,
  disabled = false,
}) => {
  const { translate } = useTranslation();
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const { permissions } = useCurrentGroup();
  const { user: currentUser } = useAuthentication();

  const [groupPayouts, setGroupPayouts] = useState<PayoutsBase[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [accessDenied, setAccessDenied] = useState<boolean>(false);

  const fetchData = useCallback(async () => {
    try {
      const groupId = Number.parseInt(organization.groupId, 10);

      const groupPayoutsResponse = await groupsClient.getGroupPayouts(groupId);

      let payouts: PayoutsBase[] = [];
      if (permissions?.canViewRevenueDetails || permissions?.canConfigurePayouts) {
        payouts =
          groupPayoutsResponse.data
            ?.filter(
              (payout) => payout.user?.userId !== undefined && payout.percentage !== undefined,
            )
            ?.map((payout) => {
              return {
                creatorId: String(payout.user?.userId),
                percentage: payout.percentage?.toString() ?? '',
              };
            }) ?? [];
      } else {
        // prefilter payouts to be only self if non-privileged user
        payouts =
          groupPayoutsResponse.data
            ?.filter(
              (payout) =>
                payout.user?.userId === currentUser?.id && payout.percentage !== undefined,
            )
            ?.map((payout) => {
              return {
                creatorId: String(payout.user?.userId),
                percentage: payout.percentage?.toString() ?? '',
              };
            }) ?? [];
      }

      setGroupPayouts(payouts);
    } catch (e) {
      if (
        e != null &&
        typeof e === 'object' &&
        'response' in e &&
        e.response != null &&
        typeof e.response === 'object' &&
        'status' in e.response &&
        e.response.status === HttpStatusCodes.FORBIDDEN
      ) {
        setAccessDenied(true);
      } else {
        setError(translate('Error.FailedToLoadGroupPayouts'));
      }
      setGroupPayouts(null);
    }
  }, [organization.groupId, translate, permissions, currentUser?.id]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- existing asynchronous payout fetch updates state after the response
    void fetchData();
  }, [fetchData]);

  const onSave = useCallback(
    async (payouts: PayoutsBase[]) => {
      try {
        const filteredPayouts = payouts.filter((payout) =>
          Number.isInteger(Number.parseInt(payout.percentage, 10)),
        );

        const payoutRecipients: Array<RobloxGroupsApiPayoutRecipientRequest> = filteredPayouts.map(
          (payout) => {
            return {
              recipientId: Number.parseInt(payout.creatorId, 10),
              recipientType: RobloxGroupsApiPayoutRecipientRequestRecipientTypeEnum.NUMBER_0, // User
              amount: Number.parseInt(payout.percentage, 10),
            };
          },
        );

        const groupId = Number.parseInt(organization.groupId, 10);
        await groupsClient.updateGroupRecurringPayouts(groupId, {
          payoutType: RobloxGroupsApiPayoutRequestPayoutTypeEnum.NUMBER_2, // Percentage
          recipients: payoutRecipients,
        });

        setGroupPayouts(filteredPayouts);

        logOrganizationsEvent(
          unifiedLogger,
          OrganizationsEventName.ClickOrgsConfirmRecurringPayout,
          {
            group_id: organization?.groupId ?? '',
            type: PayoutType.Group,
            payouts: JSON.stringify(payouts),
          },
        );

        return { updateSucceeded: true, translatedErrorMessage: null };
      } catch (e: unknown) {
        // Groups api returns its already translated user facing error message
        let updateErrorMessage = '';
        if (
          e != null &&
          typeof e === 'object' &&
          'response' in e &&
          e.response instanceof Response
        ) {
          const errorResponse: unknown = await e.response.json();
          if (
            errorResponse != null &&
            typeof errorResponse === 'object' &&
            'errors' in errorResponse &&
            Array.isArray(errorResponse.errors)
          ) {
            const payoutError: unknown = errorResponse.errors[0];
            if (
              payoutError != null &&
              typeof payoutError === 'object' &&
              'userFacingMessage' in payoutError &&
              typeof payoutError.userFacingMessage === 'string'
            ) {
              updateErrorMessage = payoutError.userFacingMessage;
            }
          }
        }
        // Error will be shown in ConfigurePayoutsForm
        return { updateSucceeded: false, translatedErrorMessage: updateErrorMessage };
      }
    },
    [organization, unifiedLogger],
  );

  return (
    <Grid container>
      {accessDenied && (
        <Grid container item XSmall={12} wrap='wrap'>
          <ErrorPage errorCode={StatusCodes.FORBIDDEN} />
        </Grid>
      )}
      {error !== null && (
        <Grid container justifyContent='center'>
          <Typography color='error'>{error}</Typography>
        </Grid>
      )}
      {!groupPayouts ? (
        error === null &&
        !accessDenied && (
          <Grid container justifyContent='center'>
            <CircularProgress color='secondary' />
          </Grid>
        )
      ) : (
        <PayoutsDetails
          organization={organization}
          payouts={groupPayouts}
          onSave={onSave}
          payoutType={PayoutType.Group}
          disabled={disabled}
        />
      )}
    </Grid>
  );
};

export default GroupPayoutsView;
