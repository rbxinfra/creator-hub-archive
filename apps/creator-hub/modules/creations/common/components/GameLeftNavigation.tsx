import type { FunctionComponent } from 'react';
import React, { useMemo, useCallback } from 'react';
import { useRouter } from 'next/router';
import { useQuery } from '@tanstack/react-query';
import { HoldState } from '@rbx/client-ownership-transfer-api/v1';
import { useFlag } from '@rbx/flags';
import { Icon } from '@rbx/foundation-ui';
import { useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import { useLocalStorage } from '@rbx/react-utilities';
import { Divider, Grid } from '@rbx/ui';
import { enhancedAntiCheatAccess as enhancedAntiCheatAccessFlag } from '@generated/flags/antiCheat';
import { enableEnvironments as enableEnvironmentsFlag } from '@generated/flags/collaborativeTools';
import {
  isAnalyticsAssistantChatEnabled as isAnalyticsAssistantChatEnabledFlag,
  isClientSessionsEnabled as isClientSessionsEnabledFlag,
  isObservabilityDataCapturesEnabled as isObservabilityDataCapturesEnabledFlag,
  isJourneyEventsEnabled as isJourneysEnabledFlag,
  isLimitedAnalyticsAdminMonitoringNavigationEnabled as isLimitedAnalyticsAdminMonitoringNavigationEnabledFlag,
  showVideoServiceDashboard as showVideoServiceDashboardFlag,
} from '@generated/flags/creatorAnalytics';
import { isCreationsNavigationReorderEnabled as isCreationsNavigationReorderEnabledFlag } from '@generated/flags/creatorPlatform';
import {
  isBadgeServiceAnalyticsEnabled as isBadgeServiceAnalyticsEnabledFlag,
  isQueueServiceAnalyticsEnabled as isQueueServiceAnalyticsEnabledFlag,
} from '@generated/flags/extendedServices';
import { isLeaderboardConfigsEnabled as isLeaderboardConfigsEnabledFlag } from '@generated/flags/leaderboards';
import { presetChatEnabled as presetChatEnabledFlag } from '@generated/flags/presetChat';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useAuthentication } from '@modules/authentication/providers';
import coreContentClient from '@modules/clients/coreContent';
import { IXPLayers } from '@modules/clients/ixpExperiments';
import { TransferCreatorType, TransferResourceType } from '@modules/clients/ownershipTransferApi';
import type { UniversePermissions } from '@modules/clients/universePermissions';
import useComputeFunctionsFlag from '@modules/compute-functions/hooks/useComputeFunctionsFlag';
import { useAnalyticsExperiencePermissions } from '@modules/experience-analytics-shared/hooks/useAnalyticsPermissions';
import { usePinnedDashboardsQuery } from '@modules/experience-analytics/custom-dashboards/hooks/usePinnedDashboardsQuery';
import useCurrentGroupPermissions from '@modules/group/hooks/useCurrentGroup';
import { uninitializedUniverseId } from '@modules/miscellaneous/common';
import { useStudioEditPlaceLauncher } from '@modules/miscellaneous/hooks';
import useIXPParameters from '@modules/miscellaneous/hooks/useIXPParameters';
import useStudio from '@modules/miscellaneous/hooks/useStudio';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useUniverseId } from '@modules/monetization-shared/route/useUniverseId';
import NavigationFeatureManager from '@modules/navigation/feature/implementations/NavigationFeatureManager';
import type Feature from '@modules/navigation/feature/interfaces/Feature';
import Features from '@modules/navigation/leftNavigation/components/Features';
import getCategoryItemId from '@modules/navigation/leftNavigation/utils/getCategoryItemId';
import { useCreatorGameopsFlags } from '@modules/player-support/flags/useCreatorGameopsFlags';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import { useGetGroupInfo } from '@modules/react-query/groupMembers';
import {
  useOwnsAnyGroupQuery,
  useUniversePermissions,
} from '@modules/react-query/groups/resolvedPermissionsQueries';
import { useGetLatestTransfer } from '@modules/react-query/ownershipTransfer/ownershipTransferQueries';
import useSocialLinksBehavior from '@modules/social-links/hooks/useSocialLinksBehavior';
import GameStatus from '../../game/components/GameStatus';
import type { CreationsFeatureSettings } from '../creationsFeatureManager';
import {
  creationsFeatureManager,
  reorderedCreationsFeatureManager,
  GameLeftNavigationSectionTitleKeys,
} from '../creationsFeatureManager';
import {
  useCreationsCustomSettings,
  CreationsCustomSettingsProvider,
} from '../implementations/creationsCustomSettings';

type GameLeftNavigationProps = {
  readonly pinnedDashboardFeatures?: Feature<CreationsFeatureSettings>[];
};

const ADS_MANAGER_ADORNMENT = (
  <Icon
    name='icon-regular-arrow-up-right-from-square'
    size='Small'
    aria-hidden
    data-testid='ads-manager-external-icon'
  />
);

const EMPTY_PINNED_DASHBOARD_FEATURES: Feature<CreationsFeatureSettings>[] = [];

// Every universe permission granted, for laying out the items they could show while they load.
const ALL_UNIVERSE_PERMISSIONS: Required<UniversePermissions> = {
  canEdit: true,
  canPublish: true,
  canMonetize: true,
  canViewAnalytics: true,
  canDeleteDataStoreEntries: true,
  canDeleteDataStores: true,
  canListDataStores: true,
  canCreateSecrets: true,
  canDeleteSecrets: true,
  canEditSecrets: true,
  canManageWebhooks: true,
  canManageAlerts: true,
  canManageBans: true,
};

const toPlaceholderFeature = (key: string): Feature<CreationsFeatureSettings> => ({
  key: `placeholder-${key}`,
  nameKey: '',
  isPlaceholder: true,
});

// Lays out `features` in order, with a placeholder for each one missing from `shownFeatures`.
// An expanded category shows its sub-features (the tree keeps a stored expanded id even for a
// category that appears later), so they hold their slots the same way.
const withPlaceholders = (
  features: Feature<CreationsFeatureSettings>[],
  shownFeatures: Feature<CreationsFeatureSettings>[],
  expandedItemIds: ReadonlySet<string>,
): Feature<CreationsFeatureSettings>[] =>
  features.map((feature) => {
    const shownFeature = shownFeatures.find(({ key }) => key === feature.key);
    if (!feature.subFeatures || !expandedItemIds.has(getCategoryItemId(feature.key))) {
      return shownFeature ?? toPlaceholderFeature(feature.key);
    }
    return {
      ...(shownFeature ?? toPlaceholderFeature(feature.key)),
      subFeatures: withPlaceholders(
        feature.subFeatures,
        shownFeature?.subFeatures ?? [],
        expandedItemIds,
      ),
    };
  });

// About a column of top-level rows, shown until the navigation-reorder flag picks the layout.
const NAVIGATION_LAYOUT_PLACEHOLDER_COUNT = 10;
const NAVIGATION_LAYOUT_PLACEHOLDERS = Array.from(
  { length: NAVIGATION_LAYOUT_PLACEHOLDER_COUNT },
  (_, index) => toPlaceholderFeature(`layout-${index}`),
);

const filterDisabledItems = (
  features: Feature<CreationsFeatureSettings>[],
  settings: CreationsFeatureSettings,
) => {
  const filter = (feats: Feature<CreationsFeatureSettings>[]) => {
    return feats.reduce((accumulator, currentFeature) => {
      if (currentFeature.isEnabledOnSettings?.(settings) ?? true) {
        let feature: Feature<CreationsFeatureSettings> = currentFeature;

        if (currentFeature.subFeatures) {
          feature = {
            ...currentFeature,
            subFeatures: filter([...currentFeature.subFeatures]),
          };
        }
        accumulator.push(feature);
      }

      return accumulator;
    }, [] as Feature<CreationsFeatureSettings>[]);
  };

  return filter(features);
};

const GameLeftNavigation: FunctionComponent<React.PropsWithChildren<GameLeftNavigationProps>> = ({
  pinnedDashboardFeatures = EMPTY_PINNED_DASHBOARD_FEATURES,
}) => {
  const router = useRouter();
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const getFeatureName = useCallback(
    (feature: Feature<CreationsFeatureSettings>) => {
      switch (feature.nameKey) {
        case 'Title.Publish':
          return tPendingTranslation(
            'Publish',
            'Experience navigation group for audience, game details, content rating, and advanced settings',
            translationKey('Title.Publish', TranslationNamespace.Navigation),
          );
        case 'Heading.AdRevenue':
          return tPendingTranslation(
            'Ad revenue',
            'Experience navigation Ad revenue',
            translationKey('Heading.AdRevenue', TranslationNamespace.Navigation),
          );
        case 'Heading.AvatarItemCommissions':
          return tPendingTranslation(
            'Avatar Item Commissions',
            'Avatar Item Commissions',
            translationKey('Heading.AvatarItemCommissions', TranslationNamespace.Navigation),
          );
        case 'Heading.TeamAndAccess':
          return tPendingTranslation(
            'Team & Access',
            'Experience navigation group for permissions and activity history',
            translationKey('Heading.TeamAndAccess', TranslationNamespace.Navigation),
          );
        case 'Heading.Monetize':
          return tPendingTranslation(
            'Monetize',
            'Experience navigation group for monetization products, pricing, shop, and rewards',
            translationKey('Heading.Monetize', TranslationNamespace.Navigation),
          );
        case 'Heading.Operate':
          return tPendingTranslation(
            'Operate',
            'Experience navigation group for server management, monitoring, alerts, and service analytics',
            translationKey('Heading.Operate', TranslationNamespace.Navigation),
          );
        case 'Heading.Players':
          return tPendingTranslation(
            'Players',
            'Experience navigation group for feedback, events, localization, badges, and player services',
            translationKey('Heading.Players', TranslationNamespace.Navigation),
          );
        default:
          return undefined;
      }
    },
    [tPendingTranslation],
  );
  const { locale } = useLocalization();
  const { dialog, isCompatible } = useStudio();
  const {
    gameDetails: currentGameDetails,
    canConfigure: currentCanConfigure,
    isLoadingGame,
  } = useCurrentGame();
  // The provider stays mounted between experience pages and keeps the previous experience's
  // details and access until the next one loads. Read them as unknown until then, or that
  // experience's items would show on the new one and then vanish.
  const gameDetails = isLoadingGame ? null : currentGameDetails;
  const canConfigure = isLoadingGame ? null : currentCanConfigure;
  const { data: permissions, isLoading: isLoadingPermissions } = useUniversePermissions(
    gameDetails?.id,
  );
  const { status: authenticationStatus, user } = useAuthentication();
  const userId = user?.id;
  const currentGroup = useCurrentGroup();
  const { permissions: groupPermissions } = useCurrentGroupPermissions();
  const {
    data: { shouldHideSocialLinksSection },
  } = useSocialLinksBehavior();

  const creationsCustomSettings = useCreationsCustomSettings();
  const {
    isPending: isPendingAnalyticsExperiencePermissions,
    isError: _isAnalyticsExperiencePermissionsError,
    experienceHasPerformanceMonitoringAccess: _experienceHasPerformanceMonitoringAccess,
    experienceHasExperimentationMinDau: _experienceHasExperimentationMinDau,
    experienceHasNoInGameExperiment: _experienceHasNoInGameExperiment,
    ...analyticsUserPermissions
  } = useAnalyticsExperiencePermissions(gameDetails?.id ?? uninitializedUniverseId);
  // The analytics query is disabled without a valid universe id (game not loaded, no game, or a
  // restricted game's id 0) and then reports pending forever, so only wait on it when it can run.
  const hasValidUniverseId = (gameDetails?.id ?? 0) > 0;
  const isAwaitingAnalyticsExperiencePermissions =
    hasValidUniverseId && isPendingAnalyticsExperiencePermissions;
  const shouldCheckTransferTarget =
    canConfigure === false && !analyticsUserPermissions.userCanViewAnalyticsForUniverse;
  // Overview only shows for a transfer to a group the viewer owns, and the transfer API rejects
  // viewers who are neither the owner nor a participant, so skip the lookup for viewers who own
  // no group. A failed group lookup falls back to checking the transfer.
  const signedInUserId = authenticationStatus === 'success' ? userId : undefined;
  const ownsAnyGroupQuery = useOwnsAnyGroupQuery(
    shouldCheckTransferTarget ? signedInUserId : undefined,
  );
  // null: the group lookup failed.
  const mayOwnTransferTarget = ownsAnyGroupQuery.data === null || ownsAnyGroupQuery.data === true;
  const { data: latestTransfer, isLoading: isLoadingLatestTransfer } = useGetLatestTransfer(
    TransferResourceType.Universe,
    shouldCheckTransferTarget && mayOwnTransferTarget ? gameDetails?.id : undefined,
  );
  const isPendingTransferToGroup =
    latestTransfer?.targetCreator.creatorType === TransferCreatorType.Group &&
    (latestTransfer.holdState === HoldState.Pending ||
      latestTransfer.holdState === HoldState.Accepted);
  const { data: transferTargetGroup, isLoading: isLoadingTransferTargetGroup } = useGetGroupInfo(
    isPendingTransferToGroup ? latestTransfer.targetCreator.creatorId.toString() : undefined,
  );
  // isLoading rather than isPending: these queries are skipped for most viewers, and a skipped
  // query stays pending.
  const isResolvingTransferTarget =
    shouldCheckTransferTarget &&
    (ownsAnyGroupQuery.isLoading || isLoadingLatestTransfer || isLoadingTransferTargetGroup);
  const { enablePlayerSupport } = useCreatorGameopsFlags('enablePlayerSupport', {
    universeId: gameDetails?.id ?? 0,
  });
  const { ready: isClientSessionsReady, value: isClientSessionsEnabledValue } = useFlag(
    isClientSessionsEnabledFlag,
    {
      universeId: gameDetails?.id ?? 0,
    },
  );
  const {
    ready: isObservabilityDataCapturesReady,
    value: isObservabilityDataCapturesEnabledValue,
  } = useFlag(isObservabilityDataCapturesEnabledFlag, {
    universeId: gameDetails?.id ?? uninitializedUniverseId,
  });
  const { ready: isAnalyticsAssistantChatReady, value: isAnalyticsAssistantChatEnabledValue } =
    useFlag(isAnalyticsAssistantChatEnabledFlag);
  const { ready: isLeaderboardConfigsReady, value: isLeaderboardConfigsEnabledValue } = useFlag(
    isLeaderboardConfigsEnabledFlag,
  );
  const { ready: isPresetChatReady, value: isPresetChatEnabledValue } =
    useFlag(presetChatEnabledFlag);
  const { ready: isJourneysReady, value: isJourneysEnabledValue } = useFlag(isJourneysEnabledFlag, {
    universeId: gameDetails?.id ?? uninitializedUniverseId,
  });
  const { ready: isEnhancedAntiCheatReady, value: isEnhancedAntiCheatEnabledValue } = useFlag(
    enhancedAntiCheatAccessFlag,
  );
  const {
    ready: isLimitedAnalyticsAdminMonitoringNavigationReady,
    value: isLimitedAnalyticsAdminMonitoringNavigationEnabled,
  } = useFlag(isLimitedAnalyticsAdminMonitoringNavigationEnabledFlag);
  const { ready: isQueueServiceAnalyticsReady, value: isQueueServiceAnalyticsEnabled } = useFlag(
    isQueueServiceAnalyticsEnabledFlag,
  );
  const { ready: isBadgeServiceAnalyticsReady, value: isBadgeServiceAnalyticsEnabled } = useFlag(
    isBadgeServiceAnalyticsEnabledFlag,
  );
  const { ready: enableEnvironmentsReady, value: enableEnvironmentsValue } =
    useFlag(enableEnvironmentsFlag);
  const { ready: showVideoServiceDashboardReady, value: showVideoServiceDashboardValue } = useFlag(
    showVideoServiceDashboardFlag,
  );
  const { params: gameAppealsParams } = useIXPParameters(IXPLayers.CreatorHubGameAppeals);
  const { isEnabled: isComputeFunctionsEnabled } = useComputeFunctionsFlag(gameDetails?.id);
  // games-api gives restricted games an ID of 0, so game appeals read permissions for the route's ID.
  const { universeId: routeUniverseId } = useUniverseId();
  const { data: gameAppealsPermissions } = useUniversePermissions(
    gameAppealsParams.gameAppealsEnabled ? routeUniverseId : undefined,
  );
  const { launch } = useStudioEditPlaceLauncher();
  const { data: eligibilityData } = useQuery({
    queryKey: ['coreContentBatchGetUniversePublishEligibility', gameDetails?.id ?? 0],
    queryFn: () =>
      coreContentClient.coreContentBatchGetUniversePublishEligibility({
        coreContentBatchGetUniversePublishEligibilityRequest: {
          universeIds: [gameDetails?.id ?? 0],
        },
      }),
    enabled: !!gameDetails?.id,
  });
  const canGetSelectEligibilityData = useMemo(() => {
    if (
      !(
        eligibilityData &&
        gameDetails &&
        gameDetails.id &&
        eligibilityData.universeEligibilities[gameDetails.id.toString()]
      )
    ) {
      return false;
    }
    return (
      eligibilityData.universeEligibilities[gameDetails.id.toString() ?? '']?.indicator !== null &&
      eligibilityData.universeEligibilities[gameDetails.id.toString() ?? '']?.indicator !==
        undefined
    );
  }, [eligibilityData, gameDetails]);

  const { ready: isNavigationReorderReady, value: isNavigationReorderEnabled } = useFlag(
    isCreationsNavigationReorderEnabledFlag,
  );
  // Until the game settles, universe-scoped flags are evaluated for universe 0/-1, which gives
  // the flag's default or a local override, so their values can't be trusted before then.
  const isGameSettled = !isLoadingGame;
  // The provider keeps the previous experience's custom settings while it loads the next one's,
  // so they're unknown until it settles.
  const areCustomSettingsPending =
    creationsCustomSettings.status === 'initial' || creationsCustomSettings.status === 'loading';
  // Access checks that are still loading. The configuration call isn't one of them: once the game
  // settles, a null canConfigure means the call failed and reads as "can't configure".
  const isAnalyticsAccessPending = isLoadingGame || isAwaitingAnalyticsExperiencePermissions;
  const areUniversePermissionsPending = isLoadingGame || isLoadingPermissions;
  const featureManager =
    isNavigationReorderReady && isNavigationReorderEnabled
      ? reorderedCreationsFeatureManager
      : creationsFeatureManager;
  const allFeatures = featureManager.getAllFeatures();

  const [expandedItemsBySection, setExpandedItemsBySection] = useLocalStorage<
    Record<string, string[]>
  >('creator-hub:game-left-nav-expanded', {});
  const expandedItemIds = useMemo(
    () => new Set(Object.values(expandedItemsBySection).flat()),
    [expandedItemsBySection],
  );

  const enabledFeatures = useMemo(() => {
    // Which layout to render is unknown until the reorder flag is ready, and rendering the legacy
    // one first would swap the whole tree when it resolves.
    if (!isNavigationReorderReady) {
      return NAVIGATION_LAYOUT_PLACEHOLDERS;
    }

    const isExperienceCreatedByCurrentUser =
      gameDetails?.creator?.type === 'User' && gameDetails?.creator?.id === userId;
    const isExperienceCreatedByCurrentGroup =
      gameDetails?.creator?.type === 'Group' && gameDetails?.creator?.id === currentGroup?.id;
    const canManageWebhooks = permissions?.canManageWebhooks === true;
    // Every field reads as "no" while its source is pending, so nothing shows and then vanishes.
    const mergedSettings = {
      ...creationsCustomSettings,
      // Set per experience, so a pending value can be the previous experience's.
      isManagedPricingEnabled:
        !areCustomSettingsPending && creationsCustomSettings.isManagedPricingEnabled,
      ...analyticsUserPermissions,
      isAnalyticsAssistantChatEnabled:
        isAnalyticsAssistantChatReady && isAnalyticsAssistantChatEnabledValue,
      isLeaderboardConfigsEnabled: isLeaderboardConfigsReady && isLeaderboardConfigsEnabledValue,
      isPresetChatEnabled: isPresetChatReady ? isPresetChatEnabledValue : undefined,
      isJourneysEnabled: isGameSettled && isJourneysReady && isJourneysEnabledValue,
      isEnhancedAntiCheatEnabled: isEnhancedAntiCheatReady && isEnhancedAntiCheatEnabledValue,
      canViewMonitoringNavigation:
        analyticsUserPermissions.userCanViewAnalyticsForUniverse ||
        (isLimitedAnalyticsAdminMonitoringNavigationReady &&
          isLimitedAnalyticsAdminMonitoringNavigationEnabled),
      isQueueServiceAnalyticsEnabled:
        isQueueServiceAnalyticsReady && isQueueServiceAnalyticsEnabled,
      isBadgeServiceAnalyticsEnabled:
        isBadgeServiceAnalyticsReady && isBadgeServiceAnalyticsEnabled,
      // Without the user check, a missing user and a missing group would match.
      isOwnershipTransferTarget: userId != null && transferTargetGroup?.ownerId === userId,
      showVideoServiceDashboard: showVideoServiceDashboardReady && showVideoServiceDashboardValue,
      isClientSessionsEnabled:
        isGameSettled && isClientSessionsReady ? isClientSessionsEnabledValue : undefined,
      isObservabilityDataCapturesEnabled:
        isGameSettled &&
        isObservabilityDataCapturesReady &&
        isObservabilityDataCapturesEnabledValue,
      enablePlayerSupport: isGameSettled && (enablePlayerSupport ?? false),
      isComputeFunctionsEnabled: isGameSettled && isComputeFunctionsEnabled,
      isStudioCompatible: isCompatible,
      hasValidUniverseId,
      canConfigure: canConfigure ?? false,
      permissions: permissions ?? null,
      canConfigureExperienceEvents:
        isExperienceCreatedByCurrentUser || groupPermissions?.canManageExperienceEvents === true,
      canManageWebhooks,
      locale,
      isExperienceCreatedByCurrentUserOrGroup:
        isExperienceCreatedByCurrentUser || isExperienceCreatedByCurrentGroup,
      shouldHideSocialLinksSection,
      canGetSelectEligibilityData,
      enableEnvironments: enableEnvironmentsReady && enableEnvironmentsValue,
      isGameAppealsEnabled: gameAppealsParams.gameAppealsEnabled ?? false,
      canEditGame: gameAppealsPermissions?.canEdit ?? false,
    };
    // mergedSettings with every pending access check granted: what could still show once they
    // land. Most pending flags and settings read as off here too. They gate items that are usually
    // off, and a slot held for one of those would be a gap that closes later and moves the rows
    // below it up. The few whose items usually show read at their usual value instead.
    const possibleAnalyticsUserPermissions: typeof analyticsUserPermissions =
      isAnalyticsAccessPending
        ? {
            userCanViewAnalyticsForUniverse: true,
            userCanManageAnalyticsAlertForUniverse: true,
            canSaveCustomDashboards: true,
            experienceHasInsightsAccess: true,
          }
        : analyticsUserPermissions;
    const possibleSettings: typeof mergedSettings = {
      ...mergedSettings,
      ...possibleAnalyticsUserPermissions,
      canViewMonitoringNavigation:
        isAnalyticsAccessPending || mergedSettings.canViewMonitoringNavigation,
      canConfigure: isLoadingGame || mergedSettings.canConfigure,
      canConfigureExperienceEvents: isLoadingGame || mergedSettings.canConfigureExperienceEvents,
      isExperienceCreatedByCurrentUserOrGroup:
        isLoadingGame || mergedSettings.isExperienceCreatedByCurrentUserOrGroup,
      hasValidUniverseId: isLoadingGame || mergedSettings.hasValidUniverseId,
      permissions: areUniversePermissionsPending
        ? ALL_UNIVERSE_PERMISSIONS
        : mergedSettings.permissions,
      canManageWebhooks: areUniversePermissionsPending || mergedSettings.canManageWebhooks,
      isOwnershipTransferTarget:
        isResolvingTransferTarget || mergedSettings.isOwnershipTransferTarget,
      // Universe flags are read again once the game loads. Journeys is on for every universe by
      // default, Client Sessions is off by default (which shows Server Management), and preset Chat
      // is on everywhere.
      isJourneysEnabled: !(isGameSettled && isJourneysReady) || mergedSettings.isJourneysEnabled,
      isClientSessionsEnabled: mergedSettings.isClientSessionsEnabled ?? false,
      isPresetChatEnabled: mergedSettings.isPresetChatEnabled ?? true,
    };
    const shownFeatures = filterDisabledItems(allFeatures, mergedSettings);
    // A feature hidden now that could still show once its pending data lands holds its slot, so it
    // replaces its placeholder instead of pushing the rows below it down. With nothing pending, the
    // two lists match and there are no placeholders.
    const topLevelFeatures = withPlaceholders(
      filterDisabledItems(allFeatures, possibleSettings),
      shownFeatures,
      expandedItemIds,
    );

    const mapFeature = (
      currentFeature: Feature<CreationsFeatureSettings>,
    ): Feature<CreationsFeatureSettings> => {
      const feature = currentFeature.subFeatures
        ? {
            ...currentFeature,
            subFeatures: currentFeature.subFeatures.map(mapFeature),
          }
        : currentFeature;
      if (feature.key === 'customDashboardsCategory' && feature.subFeatures) {
        return {
          ...feature,
          subFeatures: feature.subFeatures.concat(pinnedDashboardFeatures),
        };
      }
      switch (feature.key) {
        case 'editInStudio':
          return {
            ...feature,
            onSelectFeature: () => launch(gameDetails?.id ?? 0, gameDetails?.rootPlaceId ?? 0),
          };
        case 'sponsor':
          return {
            ...feature,
            adornment: ADS_MANAGER_ADORNMENT,
            getExternalPath: () => {
              if (!gameDetails?.id) {
                return '';
              }
              return feature.getExternalPath?.(gameDetails.id) ?? '';
            },
          };
        case 'viewOnRobloxLink':
          return {
            ...feature,
            getExternalPath: () => {
              if (!gameDetails?.rootPlaceId) {
                return '';
              }
              return feature.getExternalPath?.(gameDetails.rootPlaceId) ?? '';
            },
          };
        default:
          return feature;
      }
    };

    return topLevelFeatures.flatMap((currentFeature) => {
      let feature = mapFeature(currentFeature);

      if (feature.key === 'configureCategory') {
        feature = { ...feature, nameKey: 'Heading.Configurations' };
      }

      if (feature.key !== 'safetyCategory') {
        return [feature];
      }

      const moderation = feature.subFeatures?.find((subFeature) => subFeature.key === 'bans');
      if (!moderation) {
        return [feature];
      }

      return [
        { ...moderation, sectionTitleKey: undefined },
        {
          ...feature,
          subFeatures: feature.subFeatures?.filter((subFeature) => subFeature.key !== 'bans'),
        },
      ];
    });
  }, [
    isNavigationReorderReady,
    isAnalyticsAccessPending,
    areUniversePermissionsPending,
    isResolvingTransferTarget,
    isLoadingGame,
    expandedItemIds,
    isGameSettled,
    gameDetails,
    hasValidUniverseId,
    userId,
    currentGroup?.id,
    canConfigure,
    creationsCustomSettings,
    areCustomSettingsPending,
    analyticsUserPermissions,
    transferTargetGroup,
    isAnalyticsAssistantChatReady,
    isAnalyticsAssistantChatEnabledValue,
    isLeaderboardConfigsReady,
    isLeaderboardConfigsEnabledValue,
    isPresetChatReady,
    isPresetChatEnabledValue,
    isJourneysReady,
    isJourneysEnabledValue,
    isEnhancedAntiCheatReady,
    isEnhancedAntiCheatEnabledValue,
    isLimitedAnalyticsAdminMonitoringNavigationReady,
    isLimitedAnalyticsAdminMonitoringNavigationEnabled,
    isQueueServiceAnalyticsReady,
    isQueueServiceAnalyticsEnabled,
    isBadgeServiceAnalyticsReady,
    isBadgeServiceAnalyticsEnabled,
    showVideoServiceDashboardReady,
    showVideoServiceDashboardValue,
    isClientSessionsReady,
    isClientSessionsEnabledValue,
    isObservabilityDataCapturesReady,
    isObservabilityDataCapturesEnabledValue,
    enablePlayerSupport,
    isComputeFunctionsEnabled,
    isCompatible,
    permissions,
    groupPermissions?.canManageExperienceEvents,
    locale,
    allFeatures,
    launch,
    shouldHideSocialLinksSection,
    canGetSelectEligibilityData,
    pinnedDashboardFeatures,
    enableEnvironmentsReady,
    enableEnvironmentsValue,
    gameAppealsParams.gameAppealsEnabled,
    gameAppealsPermissions?.canEdit,
  ]);

  const enabledFeaturesFlatten = useMemo(
    () => NavigationFeatureManager.flattenFeatures(enabledFeatures),
    [enabledFeatures],
  );
  const activeFeature = useMemo(
    () =>
      enabledFeaturesFlatten.find(
        (feature) =>
          !feature.isPlaceholder &&
          (NavigationFeatureManager.matchFeaturePath(feature, router.pathname, router.query) ||
            (feature.subPath && router.pathname.endsWith(feature.subPath))),
      ),
    [enabledFeaturesFlatten, router.pathname, router.query],
  );
  // Busy while rows are held for items that may still appear.
  const isNavBusy = enabledFeaturesFlatten.some((feature) => feature.isPlaceholder);

  const handleExpandedItemsChange = useCallback(
    (sectionKey: string) => (_event: React.SyntheticEvent | null, itemIds: string[]) => {
      setExpandedItemsBySection((prev) => ({ ...prev, [sectionKey]: itemIds }));
    },
    [setExpandedItemsBySection],
  );

  return (
    <>
      <Grid item container direction='column'>
        <GameStatus />
        <Divider className='margin-y-[16px]' />
      </Grid>
      {GameLeftNavigationSectionTitleKeys.map((titleKey) => {
        const sectionKey = titleKey ?? 'default';
        return (
          enabledFeatures.some((feature) => feature.sectionTitleKey === titleKey) && (
            <Grid
              key={`navigation-section-${sectionKey}`}
              item
              container
              direction='column'
              aria-busy={isNavBusy || undefined}
              data-testid={isNavBusy ? 'game-left-navigation-loading' : undefined}>
              <Features
                key={`feature-${sectionKey}`}
                features={enabledFeatures.filter((feature) => feature.sectionTitleKey === titleKey)}
                activeFeature={activeFeature}
                title={titleKey && translate(titleKey)}
                name='game'
                getFeatureName={getFeatureName}
                useAnimatedIcons={isNavigationReorderReady && isNavigationReorderEnabled}
                defaultExpanded={expandedItemsBySection[sectionKey]}
                onExpandedItemsChange={handleExpandedItemsChange(sectionKey)}
                searchableWhenCollapsed
              />
            </Grid>
          )
        );
      })}
      {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- useStudio's dialog is always a fragment of Studio dialogs, never text */}
      {dialog}
    </>
  );
};

const GameLeftNavigationWithPinnedDashboards: FunctionComponent = () => {
  const { gameDetails } = useCurrentGame();

  return <GameLeftNavigationPinnedDashboards universeId={gameDetails?.id ?? 0} />;
};

type GameLeftNavigationPinnedDashboardsProps = {
  readonly universeId: number;
};

const GameLeftNavigationPinnedDashboards: FunctionComponent<
  GameLeftNavigationPinnedDashboardsProps
> = ({ universeId }) => {
  const { userCanViewAnalyticsForUniverse } = useAnalyticsExperiencePermissions(universeId);
  const canLoadPinnedDashboards = userCanViewAnalyticsForUniverse && universeId > 0;
  const { data: pinnedDashboards } = usePinnedDashboardsQuery(universeId, {
    enabled: canLoadPinnedDashboards,
  });
  const pinnedDashboardFeatures = useMemo<Feature<CreationsFeatureSettings>[]>(() => {
    if (!canLoadPinnedDashboards) {
      return [];
    }

    return (
      pinnedDashboards?.map((dashboard) => ({
        key: `customDashboard-${dashboard.id}`,
        nameKey: dashboard.name,
        displayName: dashboard.name,
        path: '/dashboard/creations/experiences/[id]/analytics/dashboards/[dashboardId]',
        query: { dashboardId: dashboard.id },
      })) ?? []
    );
  }, [canLoadPinnedDashboards, pinnedDashboards]);

  return <GameLeftNavigation pinnedDashboardFeatures={pinnedDashboardFeatures} />;
};

const GameLeftNavigationWithProvider: FunctionComponent = () => {
  return (
    <CreationsCustomSettingsProvider>
      <GameLeftNavigationWithPinnedDashboards />
    </CreationsCustomSettingsProvider>
  );
};

export default withTranslation(GameLeftNavigationWithProvider, [
  TranslationNamespace.Controls,
  TranslationNamespace.Creations,
  TranslationNamespace.AudienceReach,
  TranslationNamespace.AssetTypes,
  TranslationNamespace.Navigation,
  TranslationNamespace.Matchmaking,
  TranslationNamespace.Environments,
  TranslationNamespace.ServerManagement,
  TranslationNamespace.PlayerFeedback,
  TranslationNamespace.Publishing,
  TranslationNamespace.UnifiedNavigation,
]);
