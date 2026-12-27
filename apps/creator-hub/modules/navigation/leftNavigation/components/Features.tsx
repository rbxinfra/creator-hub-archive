import React, { useCallback, useMemo } from 'react';
import { useRouter } from 'next/router';
import { useTranslation } from '@rbx/intl';
import { useAuthentication } from '@modules/authentication/providers';
import {
  viewComputeTab,
  viewNotificationsEventMode,
  type TrackerClientRequest,
} from '@modules/eventStream/constants/eventConstants';
import CreatorDashboardContext from '@modules/eventStream/enum/CreatorDashboardContext';
import CreatorDashboardEventType from '@modules/eventStream/enum/CreatorDashboardEventType';
import CreatorDashboardSource from '@modules/eventStream/enum/CreatorDashboardSource';
import { useEventTrackerProvider } from '@modules/eventStream/eventTrackerProvider';
import unifiedLoggerClient from '@modules/eventStream/unifiedLoggerClient';
import type Feature from '../../feature/interfaces/Feature';
import LeftNavigationList from '../componentsV2/LeftNavigationList';
import type { MenuItem } from '../interface/menuItem';
import LeftNavigationMenu from './LeftNavigationMenu';

const getTrackerClientRequest = (event: CreatorDashboardEventType): TrackerClientRequest => {
  return {
    eventType: event,
    context: CreatorDashboardContext.Click,
    additionalProperties: {
      Source: CreatorDashboardSource.LeftNavigation,
    },
  };
};

const featureToMenuItem = <T,>(
  feature: Feature<T>,
  translate: (feature: Feature<T>) => string,
): MenuItem<Feature<T>> => {
  // A placeholder has no label to translate.
  const translatedName = feature.isPlaceholder ? '' : translate(feature);

  return {
    icon: feature.icon,
    activeIcon: feature.activeIcon,
    key: feature.key,
    title: translatedName || (feature.displayName ?? translatedName),
    adornment: feature.adornment,
    subItems: feature.subFeatures?.map((subFeature) => featureToMenuItem(subFeature, translate)),
    content: feature,
    isPlaceholder: feature.isPlaceholder,
  };
};

export interface FeaturesProps<T> {
  title?: string;
  features: Feature<T>[];
  activeFeature?: Feature<T>;
  variant?: 'menu' | 'list' | 'iconOnlyList';
  useAnimatedIcons?: boolean;
  defaultExpanded?: string[];
  onExpandedItemsChange?: (event: React.SyntheticEvent | null, itemIds: string[]) => void;
  name?: string;
  getFeatureName?: (feature: Feature<T>) => string | undefined;
  /** See `LeftNavigationMenuProps.searchableWhenCollapsed`. Applies to the `menu` variant. */
  searchableWhenCollapsed?: boolean;
}

function Features<T>({
  title,
  features,
  activeFeature,
  variant = 'menu',
  useAnimatedIcons = false,
  defaultExpanded,
  onExpandedItemsChange,
  name = 'features',
  getFeatureName,
  searchableWhenCollapsed,
}: FeaturesProps<T>) {
  const { trackerClient } = useEventTrackerProvider();
  const router = useRouter();
  const { translate, translateWithNamespace } = useTranslation();
  const translateFeatureName = useCallback(
    (feature: Feature<T>) =>
      getFeatureName?.(feature) ??
      (feature.nameTranslation
        ? translateWithNamespace(feature.nameTranslation.namespace, feature.nameTranslation.key)
        : translate(feature.nameKey)),
    [getFeatureName, translate, translateWithNamespace],
  );
  const { user } = useAuthentication();

  const menuItems: MenuItem<Feature<T>>[] = useMemo(
    () => features.map((feature) => featureToMenuItem(feature, translateFeatureName)),
    [features, translateFeatureName],
  );
  const handleSelectFeature = useCallback(
    async (item: MenuItem<Feature<T>>) => {
      const selectedFeature = item.content;
      const { activeTab, ...otherProps } = router.query; // remove activeTab from query to avoid param being displayed in unrelated pages
      const query = otherProps;
      unifiedLoggerClient.logClickEvent({
        eventName: `clickLeftNav.${name}.${selectedFeature.key}`,
      });
      if (selectedFeature.getExternalPath) {
        window.open(selectedFeature.getExternalPath(), '_blank');
      } else if (selectedFeature.onSelectFeature) {
        selectedFeature.onSelectFeature();
      } else if (selectedFeature.path) {
        const pathQuery = selectedFeature.getQuery?.() ?? selectedFeature.query ?? {};
        await router.push({
          pathname: selectedFeature.path,
          query: { ...otherProps, ...pathQuery },
        });
      }
      if (selectedFeature.key === 'compute') {
        trackerClient.sendEvent(viewComputeTab);
      }
      if (selectedFeature.key === 'localization') {
        trackerClient.sendEvent(
          getTrackerClientRequest(CreatorDashboardEventType.ViewLocalization),
        );
      }
      if (selectedFeature.key === 'translatorPortal') {
        trackerClient.sendEvent(
          getTrackerClientRequest(CreatorDashboardEventType.ViewTranslatorPortal),
        );
      }
      if (selectedFeature.key === 'notifications' && query.id) {
        const universeId = typeof query.id === 'string' ? query.id : query.id[0];
        trackerClient.sendEvent(viewNotificationsEventMode(user?.id, universeId));
      }
    },
    [router, user, trackerClient, name],
  );

  if (variant === 'list' || variant === 'iconOnlyList') {
    return (
      <LeftNavigationList
        header={variant === 'list' ? title : undefined}
        onSelectItem={handleSelectFeature}
        items={menuItems}
        activeKey={activeFeature?.key}
        iconOnly={variant === 'iconOnlyList'}
      />
    );
  }

  return (
    <LeftNavigationMenu
      header={title}
      onSelectItem={handleSelectFeature}
      items={menuItems}
      activeKey={activeFeature?.key}
      useAnimatedIcons={useAnimatedIcons}
      defaultExpanded={defaultExpanded}
      onExpandedItemsChange={onExpandedItemsChange}
      searchableWhenCollapsed={searchableWhenCollapsed}
    />
  );
}

export default Features;
