import type { FunctionComponent } from 'react';
import React from 'react';
import { useRouter } from 'next/router';
import { StatusCodes } from '@rbx/core';
import { useFlag } from '@rbx/flags';
import { ProgressCircle } from '@rbx/foundation-ui';
import { withTranslation } from '@rbx/intl';
import { enableGroupModerationPage } from '@generated/flags/groups';
import { ErrorPage } from '@modules/miscellaneous/error';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import GroupModeration from '../components/moderation/GroupModeration';
import useCurrentGroup from '../hooks/useCurrentGroup';

const GroupModerationContainer: FunctionComponent<React.PropsWithChildren> = () => {
  const { group, permissions, isPermissionsLoading } = useCurrentGroup();
  const { ready: isModerationFlagReady, value: isGroupModerationPageEnabled } =
    useFlag(enableGroupModerationPage);
  const router = useRouter();

  if (!group || isPermissionsLoading || !isModerationFlagReady) {
    return (
      <div className='flex justify-center'>
        <ProgressCircle ariaLabel='Progress' />
      </div>
    );
  }

  if (!isGroupModerationPageEnabled) {
    void router.replace('/404');
    return null;
  }

  return (
    <>
      {!permissions?.canManageGroupFeatures ? (
        <ErrorPage errorCode={StatusCodes.FORBIDDEN} />
      ) : (
        <GroupModeration />
      )}
    </>
  );
};

export default withTranslation(GroupModerationContainer, [TranslationNamespace.Organization]);
