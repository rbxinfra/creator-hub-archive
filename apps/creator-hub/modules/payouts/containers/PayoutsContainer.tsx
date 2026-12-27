import type { FunctionComponent } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { buildBreadcrumb, buildTitle, HubMeta } from '@rbx/creator-hub-history';
import { withTranslation, useTranslation } from '@rbx/intl';
import { Grid, CircularProgress } from '@rbx/ui';
import groupsClient from '@modules/clients/groups';
import useCurrentGroup from '@modules/group/hooks/useCurrentGroup';
import useCurrentOrganization from '@modules/group/hooks/useCurrentOrganization';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import GroupPayouts from '../components/GroupPayouts';
import NonPermissionedGroupPayouts from '../components/NonPermissionedGroupPayouts';

const PayoutsContainer: FunctionComponent = () => {
  const { translate } = useTranslation();
  const { organization } = useCurrentOrganization();
  const { permissions } = useCurrentGroup();

  const [canUseOneTimePayout, setCanUseOneTimePayout] = useState<boolean | null>(null);
  const [canUseRecurringPayout, setCanUseRecurringPayout] = useState<boolean | null>(null);

  const fetchGroupEligibility = useCallback(async () => {
    if (!organization?.groupId) {
      return;
    }

    if (permissions?.canConfigurePayouts || permissions?.canViewRevenueDetails) {
      const result = await groupsClient.getGroupPayoutRestriction(Number(organization.groupId));
      setCanUseOneTimePayout(result.canUseOneTimePayout ?? false);
      setCanUseRecurringPayout(result.canUseRecurringPayout ?? false);
    } else {
      // if non-priviliged user, assume payouts enabled so that they can attempt
      // to see the payout api calls
      setCanUseOneTimePayout(true);
      setCanUseRecurringPayout(true);
    }
  }, [organization, permissions]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- existing asynchronous eligibility fetch updates state after the response
    void fetchGroupEligibility();
  }, [fetchGroupEligibility]);

  return (
    <>
      <HubMeta
        title={buildTitle(translate('Heading.Payouts'))}
        breadcrumb={buildBreadcrumb(translate('Heading.Finances'), translate('Heading.Payouts'))}
      />
      {/* Wait until all checks are loaded before showing page content */}
      {!organization ||
      !permissions ||
      canUseOneTimePayout === null ||
      canUseRecurringPayout === null ? (
        <Grid container justifyContent='center'>
          <CircularProgress />
        </Grid>
      ) : (
        <>
          {permissions.canConfigurePayouts || permissions.canViewRevenueDetails ? (
            <GroupPayouts
              organization={organization}
              permissions={permissions}
              canUseOneTimePayout={canUseOneTimePayout}
              canUseRecurringPayout={canUseRecurringPayout}
            />
          ) : (
            <NonPermissionedGroupPayouts
              organization={organization}
              canUseRecurringPayout={canUseRecurringPayout}
            />
          )}
        </>
      )}
    </>
  );
};

export default withTranslation(PayoutsContainer, [
  TranslationNamespace.Payouts,
  TranslationNamespace.Navigation,
  TranslationNamespace.PurchaseError,
  TranslationNamespace.NotApproved,
]);
