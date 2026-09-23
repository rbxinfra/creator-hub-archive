import { useMemo } from 'react';
import { useRouter } from 'next/router';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import {
  isUpdatedPublishingFlowEnabled as isUpdatedPublishingFlowEnabledFlag,
  isUpdatedSettingsNavigationEnabled as isUpdatedSettingsNavigationEnabledFlag,
} from '@generated/flags/creatorPlatform';
import useQuestionnaireV2Gate from '@modules/experience-questionnaire/hooks/useQuestionnaireV2Gate';
import type {
  getDisplayNameParams,
  getLinkPathParams,
} from '../constants/BreadcrumbsItemConstants';
import useNavigationItemGroupState from './useNavigationItemGroupState';

export default function useAppBreadcrumbsData() {
  const { pathname } = useRouter();
  const { translate } = useTranslation();
  const { shouldUseV2: enableQuestionnaireV2 } = useQuestionnaireV2Gate();
  const { ready: isUpdatedPublishingFlowEnabledReady, value: isUpdatedPublishingFlowEnabled } =
    useFlag(isUpdatedPublishingFlowEnabledFlag);
  const {
    ready: isUpdatedSettingsNavigationEnabledReady,
    value: isUpdatedSettingsNavigationEnabled,
  } = useFlag(isUpdatedSettingsNavigationEnabledFlag);
  const {
    itemNameMapping,
    currentItemType,
    currentItemGroupId,
    isCurrentItemLoading,
    id,
    badgeId,
    passId,
    groupId,
    assetId,
    bundleId,
    experienceSubscriptionId,
    lookId,
    developerItemDetails,
    experimentId,
    environmentId,
  } = useNavigationItemGroupState();

  const displayNameParam: getDisplayNameParams = useMemo(() => {
    return {
      translate,
      itemType: currentItemType,
      enableQuestionnaireV2,
      isUpdatedPublishingFlowEnabled:
        isUpdatedPublishingFlowEnabledReady && isUpdatedPublishingFlowEnabled,
      isUpdatedSettingsNavigationEnabled:
        isUpdatedSettingsNavigationEnabledReady && isUpdatedSettingsNavigationEnabled,
      pathname,
    };
  }, [
    currentItemType,
    enableQuestionnaireV2,
    isUpdatedPublishingFlowEnabled,
    isUpdatedPublishingFlowEnabledReady,
    isUpdatedSettingsNavigationEnabled,
    isUpdatedSettingsNavigationEnabledReady,
    pathname,
    translate,
  ]);

  const pathLinkParams: getLinkPathParams = useMemo(() => {
    return {
      baseId: id?.toString(),
      badgeId: badgeId?.toString(),
      passId,
      groupId:
        groupId?.toString() ?? (currentItemGroupId ? currentItemGroupId.toString() : undefined),
      assetId,
      bundleId,
      developerItemId: developerItemDetails?.id ?? undefined,
      associatedItemType: currentItemType,
      experienceSubscriptionId,
      environmentId: environmentId ?? undefined,
      experimentId: experimentId ?? undefined,
      lookId: lookId ?? undefined,
    } satisfies getLinkPathParams;
  }, [
    id,
    badgeId,
    passId,
    groupId,
    currentItemGroupId,
    assetId,
    bundleId,
    developerItemDetails?.id,
    currentItemType,
    experienceSubscriptionId,
    environmentId,
    experimentId,
    lookId,
  ]);

  return {
    itemNameMapping,
    pathLinkParams,
    displayNameParam,
    currentItemType,
    currentItemGroupId,
    isCurrentItemLoading,
  };
}
