import type { FunctionComponent } from 'react';
import React, { useEffect, useState, useMemo, useContext, useCallback, createContext } from 'react';
import type { UniverseModel } from '@rbx/client-universes-api/v1';
import {
  SearchCreatorType,
  SearchSortParameter,
  SortOrder,
  Surface,
} from '@rbx/client-universes-api/v1';
import type { TPageSettledOutcome } from '@rbx/unified-logger';
import { usePageSettled } from '@rbx/unified-logger/react';
import type { UniverseResponse } from '@modules/clients/develop';
import gamesClient, { type GameDetailResponse } from '@modules/clients/games';
import { IXPLayers } from '@modules/clients/ixpExperiments';
import universesClient, { type V1SearchUniversesRequest } from '@modules/clients/universes';
import type { ReachStatus } from '@modules/creations/common/components/ReachStatusBadge';
import { useRAQIV2Client } from '@modules/experience-analytics-shared/context/RAQIV2ClientProvider';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import { CreatorType } from '@modules/miscellaneous/common';
import useIXPParameters from '@modules/miscellaneous/hooks/useIXPParameters';
import useExperienceAnalyticsPermission from '../hooks/useExperienceAnalyticsPermission';
import type { TCreator } from './CreatorProvider';
import type { TExperienceAnalytics } from './getExperienceAnalytics';
import { getRAQIV2ExperienceAnalytics } from './getExperienceAnalytics';

export type TExperience = Omit<UniverseResponse, 'audiences'> & {
  id: number;
  isFriendsOnly?: boolean;
  audiences?: number[];
  reachStatus?: ReachStatus | null;
};
export type TExperienceDetails = GameDetailResponse & { id: number };

// The carousel renders at most this many tiles. Per-experience analytics fan-out
// is restricted to the same top-N by `updated` so we don't pay for data the user can't see.
// Exported so `Experiences.tsx` and the provider stay in sync.
export const maxExperienceTiles = 12;

// Same sort/slice the carousel uses to pick what renders. Centralized here so the provider's
// fan-out targets and the carousel's display always agree.
const pickVisibleExperiences = (experiences: readonly TExperience[]): TExperience[] =>
  [...experiences]
    .sort((a, b) => (b.updated?.getTime() ?? 0) - (a.updated?.getTime() ?? 0))
    .slice(0, maxExperienceTiles);

export type TExperienceContext = {
  experiences: Readonly<Record<TExperience['id'], TExperience> | null>;
  // Top-N by `updated` desc, the actual set rendered by the carousel.
  visibleExperiences: readonly TExperience[] | null;
  experiencesDetails: Record<TExperienceDetails['id'], TExperienceDetails> | null;
  experiencesAnalytics: Readonly<Record<TExperience['id'], TExperienceAnalytics | null> | null>;
  removeExperience: (id: number) => void;
  updateExperience: (id: number, experience: TExperience) => void;
};

const ExperienceContext = createContext<TExperienceContext>({
  experiences: null,
  visibleExperiences: null,
  experiencesDetails: null,
  experiencesAnalytics: null,
  removeExperience: () => new Error('useExperience should be used within a ExperienceProvider'),
  updateExperience: () => new Error('useExperience should be used within a ExperienceProvider'),
});

export const useExperience = () => {
  const {
    experiences,
    visibleExperiences,
    experiencesDetails,
    experiencesAnalytics,
    removeExperience,
    updateExperience,
  } = useContext(ExperienceContext);
  return {
    experiences,
    visibleExperiences,
    experiencesDetails,
    experiencesAnalytics,
    removeExperience,
    updateExperience,
  };
};

export type TExperienceProviderProps = {
  context: TCreator;
  window: number;
};

export const ExperienceProvider: FunctionComponent<
  React.PropsWithChildren<TExperienceProviderProps>
> = ({ context, window, children }) => {
  const { client } = useRAQIV2Client(false);
  const [pageState, setPageState] = useState<TPageSettledOutcome | undefined>(undefined);
  const translationDependency = useRAQIV2TranslationDependencies();
  const getAnalyticsPermissionCheck = useExperienceAnalyticsPermission();

  const {
    params: { enableAudiencesReplacement },
  } = useIXPParameters(IXPLayers.CreatorHubCreationsPermission);

  const [experiences, setExperiences] = useState<Record<TExperience['id'], TExperience> | null>(
    null,
  );
  const [experiencesDetails, setExperiencesDetails] = useState<Record<
    TExperienceDetails['id'],
    TExperienceDetails
  > | null>(null);

  const [experiencesAnalytics, setExperiencesAnalytics] = useState<Record<
    TExperience['id'],
    TExperienceAnalytics | null
  > | null>(null);

  const getExperienceAnalytics = useCallback(
    async (universeId: number): Promise<TExperienceAnalytics | null> => {
      const result = await getRAQIV2ExperienceAnalytics(
        universeId,
        window,
        client,
        translationDependency,
      );
      return result.data;
    },
    [client, translationDependency, window],
  );

  const getExperiences = useCallback(
    async (creatorContext: TCreator) => {
      const creatorType =
        creatorContext.type === CreatorType.User ? SearchCreatorType.User : SearchCreatorType.Group;

      const searchRequest: V1SearchUniversesRequest = {
        search: undefined,
        creatorType,
        creatorTargetId: Number(creatorContext.id),
        isArchived: false,
        isPublic: undefined,
        sortOrder: SortOrder.Desc,
        sortParam: SearchSortParameter.LastUpdated,
        surface: Surface.CreatorHubHome,
        pageSize: 25,
        needsAssetOptions: true,
        needsReachStatus: true,
      };
      const response = await universesClient.searchUniverses(searchRequest);

      const { data } = response;

      return (
        data?.map((universe: UniverseModel) => ({
          ...universe,
          name: universe.name ?? undefined,
          description: universe.description ?? undefined,
          rootPlaceId: universe.rootPlaceId ?? undefined,
          privacyType: universe.privacyType ?? undefined,
          isFriendsOnly: universe.isFriendsOnly ?? undefined,
          isActive: universe.privacyType?.toLowerCase() === 'public',
          audiences: enableAudiencesReplacement ? (universe.audiences ?? undefined) : undefined,
          id: universe.id ?? 0,
          creatorType: creatorContext.type,
          creatorName: creatorContext.name,
          reachStatus: universe.reachStatus,
        })) ?? []
      );
    },
    [enableAudiencesReplacement],
  );

  const getExperienceDetails = async (universeIds: number[]) => {
    try {
      const { data = [] } = await gamesClient.getDetails(universeIds);
      const result: Record<TExperienceDetails['id'], TExperienceDetails> = {};
      for (const curr of data) {
        result[curr.id ?? 0] = { ...curr, id: curr.id ?? 0 };
      }
      return result;
    } catch {
      return {};
    }
  };

  useEffect(() => {
    const loadData = async () => {
      let isError = false;
      let loadedExperiences: TExperience[] = [];
      setExperiences(null);
      setExperiencesAnalytics(null);
      setExperiencesDetails(null);
      const canViewAnalytics = getAnalyticsPermissionCheck(context);
      try {
        loadedExperiences = await getExperiences(context);
        setExperiences(
          loadedExperiences.reduce<Record<TExperience['id'], TExperience>>((acc, curr) => {
            acc[curr.id || 0] = { ...curr, id: curr.id || 0 };
            return acc;
          }, {}),
        );
      } catch {
        isError = true;
        setExperiences([]);
      }

      // Restrict the expensive per-experience analytics fan-out and the
      // batched lookups to the carousel's visible set so we don't pay for off-screen data.
      const topExperiences = pickVisibleExperiences(loadedExperiences);
      const universeIds = topExperiences
        .map((experience) => experience.id)
        .filter((id) => id !== 0);

      // Skip analytics the user can't view; analytics-query-gateway would answer 403. Tiles show
      // the same empty metrics as when analytics have no data.
      const analyticsPromise = Promise.all(
        topExperiences.map(async (experience) =>
          (await canViewAnalytics(experience.id)) ? getExperienceAnalytics(experience.id) : null,
        ),
      ).catch(() => null);

      // Analytics polling does not determine page-settled timing.
      const details = await getExperienceDetails(universeIds);
      setPageState(isError ? 'error' : 'ready');

      const analytics = await analyticsPromise;

      if (analytics) {
        setExperiencesAnalytics(
          topExperiences.reduce<Record<TExperience['id'], TExperienceAnalytics | null>>(
            (acc, curr, index) => {
              acc[curr.id || 0] = analytics[index];
              return acc;
            },
            {},
          ),
        );
      } else {
        setExperiencesAnalytics({});
      }

      setExperiencesDetails(details);
    };

    void loadData();
  }, [
    context,
    getAnalyticsPermissionCheck,
    getExperienceAnalytics,
    getExperiences,
    enableAudiencesReplacement,
  ]);

  const removeExperience = useCallback((id: number) => {
    setExperiences((prevState) => {
      if (prevState !== null) {
        const newState = { ...prevState };
        delete newState[id];
        return newState;
      }
      return prevState;
    });
  }, []);

  const updateExperience = useCallback((id: number, experience: TExperience) => {
    setExperiences((prevState) => {
      if (prevState !== null) {
        return { ...prevState, [id]: experience };
      }
      return prevState;
    });
  }, []);

  const visibleExperiences = useMemo(
    () => (experiences ? pickVisibleExperiences(Object.values(experiences)) : null),
    [experiences],
  );

  usePageSettled(pageState);

  const value = useMemo(
    () => ({
      experiences,
      visibleExperiences,
      experiencesAnalytics,
      experiencesDetails,
      removeExperience,
      updateExperience,
    }),
    [
      experiences,
      visibleExperiences,
      experiencesAnalytics,
      experiencesDetails,
      removeExperience,
      updateExperience,
    ],
  );

  return <ExperienceContext.Provider value={value}>{children}</ExperienceContext.Provider>;
};
