'use memo';

import type { FunctionComponent } from 'react';
import React, { createContext, useCallback, useMemo } from 'react';
import { useAuthentication } from '@modules/authentication/providers';
import ChartResourceType from '@modules/charts-generic/enums/ChartResourceType';
import { OwnerType } from '@modules/clients/analytics/developerAnalyticsAggregations';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import type { ChartResourceContextType } from '../../types/ChartResourceContextType';
import { useAnalyticsOwnerOverride } from '../AnalyticsOwnerOverrideProvider';

const uninitializedCreatorId = -1;

export const CreatorResourceContext = createContext<ChartResourceContextType | null>(null);
CreatorResourceContext.displayName = 'UserResourceContext';

export const CreatorResourceProvider: FunctionComponent<React.PropsWithChildren> = ({
  children,
}) => {
  const override = useAnalyticsOwnerOverride();
  const { user } = useAuthentication();
  const currentGroup = useCurrentGroup();

  const getChartResource = useCallback(() => {
    // An override id of 0 is not a real owner, so fall back to the current group or user.
    const overrideOwnerId = override.ownerId === 0 ? undefined : override.ownerId;
    const creatorId = overrideOwnerId ?? currentGroup?.id ?? user?.id ?? uninitializedCreatorId;

    let type = null;
    if (override.ownerType) {
      type =
        override.ownerType === OwnerType.Group ? ChartResourceType.Group : ChartResourceType.User;
    } else {
      type = currentGroup ? ChartResourceType.Group : ChartResourceType.User;
    }

    return { id: creatorId, type, isLoading: creatorId === uninitializedCreatorId };
  }, [currentGroup, override.ownerId, override.ownerType, user?.id]);

  const value = useMemo(() => {
    return { getChartResource };
  }, [getChartResource]);

  return (
    <CreatorResourceContext.Provider value={value}>{children}</CreatorResourceContext.Provider>
  );
};
