// Defines the authenticated group revenue share agreements page with feature gating and layout.
import type { FunctionComponent } from 'react';
import type { NextLayoutPage } from 'next';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import { isRevenueShareAgreementsEnabled } from '@generated/flags/creatorBusiness';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import Authenticated from '@modules/authentication/Authenticated';
import useCurrentGroup from '@modules/group/hooks/useCurrentGroup';
import getOrganizationLayout from '@modules/group/layout/getOrganizationLayout';
import { PageLoading } from '@modules/miscellaneous/components';
import { PageNotFound } from '@modules/miscellaneous/error';
import LoadError from '@modules/miscellaneous/error/LoadError';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useGroups } from '@modules/providers/groups/GroupsProvider';
import RevShareGroupAgreementsContainer from '@modules/revenue-share/containers/RevShareGroupAgreementsContainer';
import { resolveRevShareAccess } from '@modules/revenue-share/utils/revSharePermissions';

const ManagedRevShareAgreementsTitle: FunctionComponent = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  return (
    <span>
      {tPendingTranslation(
        'Revenue Share Agreements',
        'Layout title for the managed (group) revenue share agreements page.',
        translationKey(
          'Heading.ManagedRevenueShareAgreements',
          TranslationNamespace.RevenueShareAgreements,
        ),
      )}
    </span>
  );
};

const RevShareGroupPageContent: FunctionComponent = () => {
  const {
    permissions,
    isPermissionsLoading: isGroupLoading,
    permissionsError,
    refreshPermission,
  } = useCurrentGroup();
  const { isFetched: isGroupsFetched } = useGroups();
  if (!isGroupsFetched || isGroupLoading) {
    return <PageLoading />;
  }
  if (permissionsError || permissions === undefined) {
    return <LoadError onReload={refreshPermission} />;
  }
  const { canManage } = resolveRevShareAccess(permissions);
  return <RevShareGroupAgreementsContainer canManage={canManage} />;
};

const RevShareGroupPage: NextLayoutPage = () => {
  const { ready, value: isEnabled } = useFlag(isRevenueShareAgreementsEnabled);
  if (!ready) {
    return <PageLoading />;
  }
  if (!isEnabled) {
    return <PageNotFound />;
  }
  return (
    <Authenticated>
      <RevShareGroupPageContent />
    </Authenticated>
  );
};

RevShareGroupPage.getPageLayout = (page) =>
  getOrganizationLayout(page, {
    title: <ManagedRevShareAgreementsTitle />,
    financeRail: true,
  });
RevShareGroupPage.loggerConfig = { rosId: RosTeams.CreatorBusiness };

export default RevShareGroupPage;
