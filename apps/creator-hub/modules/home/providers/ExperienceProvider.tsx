import type { FunctionComponent } from 'react';
import React, {
  useEffect,
  useState,
  useMemo,
  useContext,
  useCallback,
  createContext,
  useRef,
} from 'react';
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
import { IXPLayers } from '@modules/clients/ixpExperiments';
import universesClient, { type V1SearchUniversesRequest } from '@modules/clients/universes';
import type { ReachStatus } from '@modules/creations/common/components/ReachStatusBadge';
import { useRAQIV2Client } from '@modules/experience-analytics-shared/context/RAQIV2ClientProvider';
import useDeferredAnalyticsFlag from '@modules/experience-analytics-shared/hooks/useDeferredAnalyticsFlag';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import type { RAQIV2CombinedAPIClientWrapper } from '@modules/experience-analytics-shared/utils/makeRAQIV2Request';
import { CreatorType } from '@modules/miscellaneous/common';
import useIXPParameters from '@modules/miscellaneous/hooks/useIXPParameters';
import useExperienceAnalyticsPermission from '../hooks/useExperienceAnalyticsPermission';
import useHomeExperienceDetails, {
  type TExperienceDetails,
} from '../hooks/useHomeExperienceDetails';
import type { TCreator } from './CreatorProvider';
import type { TExperienceAnalytics } from './getExperienceAnalytics';
import { getRAQIV2ExperienceAnalytics } from './getExperienceAnalytics';

export type TExperience = Omit<UniverseResponse, 'audiences'> & {
  id: number;
  isFriendsOnly?: boolean;
  audiences?: number[];
  reachStatus?: ReachStatus | null;
};
type TExperienceSearch = {
  context: TCreator;
  results: Record<TExperience['id'], TExperience>;
  outcome: TPageSettledOutcome;
};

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
  isExperienceAnalyticsDeferred: boolean;
  loadExperienceAnalytics: (
    universeId: number,
    client: RAQIV2CombinedAPIClientWrapper,
  ) => Promise<void>;
  removeExperience: (id: number) => void;
  updateExperience: (id: number, experience: TExperience) => void;
};

const ExperienceContext = createContext<TExperienceContext>({
  experiences: null,
  visibleExperiences: null,
  experiencesDetails: null,
  experiencesAnalytics: null,
  isExperienceAnalyticsDeferred: false,
  loadExperienceAnalytics: () => Promise.resolve(),
  removeExperience: () => new Error('useExperience should be used within a ExperienceProvider'),
  updateExperience: () => new Error('useExperience should be used within a ExperienceProvider'),
});

export const useExperience = () => {
  const {
    experiences,
    visibleExperiences,
    experiencesDetails,
    experiencesAnalytics,
    isExperienceAnalyticsDeferred,
    loadExperienceAnalytics,
    removeExperience,
    updateExperience,
  } = useContext(ExperienceContext);
  return {
    experiences,
    visibleExperiences,
    experiencesDetails,
    experiencesAnalytics,
    isExperienceAnalyticsDeferred,
    loadExperienceAnalytics,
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
  const rolloutFlag = useDeferredAnalyticsFlag();
  const { client } = useRAQIV2Client(false);
  const translationDependency = useRAQIV2TranslationDependencies();
  const getAnalyticsPermissionCheck = useExperienceAnalyticsPermission();

  const {
    params: { enableAudiencesReplacement },
  } = useIXPParameters(IXPLayers.CreatorHubCreationsPermission);
  const audiencesReplacementOn = enableAudiencesReplacement === true;

  // Audiences are filtered at read time, so the IXP flag resolving doesn't reload the list.
  const [search, setSearch] = useState<TExperienceSearch | null>(null);
  const currentSearch = search?.context === context ? search : null;
  const searchResults = currentSearch?.results ?? null;
  const experiences = useMemo(() => {
    if (!searchResults || audiencesReplacementOn) {
      return searchResults;
    }
    return Object.fromEntries(
      Object.entries(searchResults).map(([id, experience]) => [
        id,
        { ...experience, audiences: undefined },
      ]),
    );
  }, [searchResults, audiencesReplacementOn]);
  const [loadedExperienceAnalytics, setExperiencesAnalytics] = useState<Record<
    TExperience['id'],
    TExperienceAnalytics | null
  > | null>(null);
  const experiencesAnalytics = currentSearch ? loadedExperienceAnalytics : null;

  const analyticsRequestGeneration = useRef(0);
  const completedAnalyticsRequests = useRef(new Set<number>());
  const analyticsRequestsInFlight = useRef(new Map<number, Promise<void>>());
  // Built per creator so the group-wide permission lookup starts before the experience list
  // resolves. Analytics the user can't view are skipped; analytics-query-gateway would answer 403.
  const canViewAnalytics = useMemo(
    () => getAnalyticsPermissionCheck(context),
    [context, getAnalyticsPermissionCheck],
  );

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

  const loadExperienceAnalytics = useCallback(
    async (universeId: number, analyticsClient: RAQIV2CombinedAPIClientWrapper): Promise<void> => {
      if (completedAnalyticsRequests.current.has(universeId)) {
        return;
      }

      const existingRequest = analyticsRequestsInFlight.current.get(universeId);
      if (existingRequest) {
        return existingRequest;
      }

      const requestGeneration = analyticsRequestGeneration.current;
      const request = (async () => {
        const { data } = (await canViewAnalytics(universeId))
          ? await getRAQIV2ExperienceAnalytics(
              universeId,
              window,
              analyticsClient,
              translationDependency,
            ).catch(() => ({ data: null }))
          : { data: null };
        if (requestGeneration !== analyticsRequestGeneration.current) {
          return;
        }

        completedAnalyticsRequests.current.add(universeId);
        setExperiencesAnalytics((previous) => ({ ...previous, [universeId]: data }));
      })();

      analyticsRequestsInFlight.current.set(universeId, request);
      try {
        await request;
      } finally {
        if (analyticsRequestsInFlight.current.get(universeId) === request) {
          analyticsRequestsInFlight.current.delete(universeId);
        }
      }
    },
    [canViewAnalytics, translationDependency, window],
  );

  const getExperiences = useCallback(async (creatorContext: TCreator) => {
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
        // oxlint-disable-next-line typescript/no-unsafe-enum-assignment -- the universes API's creator-type enum has the same values as the develop API's
        ...universe,
        name: universe.name ?? undefined,
        description: universe.description ?? undefined,
        rootPlaceId: universe.rootPlaceId ?? undefined,
        privacyType: universe.privacyType ?? undefined,
        isFriendsOnly: universe.isFriendsOnly ?? undefined,
        isActive: universe.privacyType?.toLowerCase() === 'public',
        audiences: universe.audiences ?? undefined,
        id: universe.id ?? 0,
        creatorType: creatorContext.type,
        creatorName: creatorContext.name,
        reachStatus: universe.reachStatus,
      })) ?? []
    );
  }, []);

  useEffect(() => {
    let isCurrent = true;
    analyticsRequestGeneration.current += 1;
    completedAnalyticsRequests.current.clear();
    analyticsRequestsInFlight.current.clear();

    const loadData = async () => {
      let results: TExperienceSearch['results'] = {};
      let outcome: TPageSettledOutcome = 'ready';
      try {
        const loadedExperiences = await getExperiences(context);
        results = Object.fromEntries(
          loadedExperiences.map((experience) => [experience.id, experience]),
        );
      } catch {
        outcome = 'error';
      }
      if (isCurrent) {
        setSearch({ context, results, outcome });
        setExperiencesAnalytics({});
      }
    };

    void loadData();
    return () => {
      isCurrent = false;
    };
  }, [context, getExperiences]);

  const removeExperience = useCallback(
    (id: number) => {
      setSearch((previous) => {
        if (previous?.context !== context) {
          return previous;
        }
        const results = { ...previous.results };
        delete results[id];
        return { ...previous, results };
      });
    },
    [context],
  );

  const updateExperience = useCallback(
    (id: number, experience: TExperience) => {
      setSearch((previous) => {
        if (previous?.context !== context) {
          return previous;
        }
        // `experience` may be the filtered copy, so keep the stored audiences.
        return {
          ...previous,
          results: {
            ...previous.results,
            [id]: { ...experience, audiences: previous.results[id]?.audiences },
          },
        };
      });
    },
    [context],
  );

  const visibleExperiences = useMemo(
    () => (experiences ? pickVisibleExperiences(Object.values(experiences)) : null),
    [experiences],
  );
  // From the stored results, so the audiences flag resolving doesn't refetch eager analytics.
  const visibleExperienceIds = useMemo(
    () =>
      searchResults
        ? pickVisibleExperiences(Object.values(searchResults)).map(({ id }) => id)
        : null,
    [searchResults],
  );
  const { data: experienceDetails, isInitialRequestPending: isExperienceDetailsPending } =
    useHomeExperienceDetails(context, visibleExperienceIds);
  const experiencesDetails = experienceDetails ?? null;
  const isExperienceAnalyticsDeferred = !rolloutFlag.ready || rolloutFlag.value;

  useEffect(() => {
    if (!rolloutFlag.ready || rolloutFlag.value || visibleExperienceIds === null) {
      return undefined;
    }

    let isCurrent = true;
    const requestGeneration = analyticsRequestGeneration.current;
    const loadEagerAnalytics = async () => {
      const analytics = await Promise.all(
        visibleExperienceIds.map(async (id) =>
          (await canViewAnalytics(id)) ? getExperienceAnalytics(id) : null,
        ),
      );
      if (!isCurrent || requestGeneration !== analyticsRequestGeneration.current) {
        return;
      }

      setExperiencesAnalytics(
        visibleExperienceIds.reduce<Record<TExperience['id'], TExperienceAnalytics | null>>(
          (result, id, index) => {
            result[id] = analytics[index];
            return result;
          },
          {},
        ),
      );
    };

    void loadEagerAnalytics().catch(() => {
      if (isCurrent && requestGeneration === analyticsRequestGeneration.current) {
        setExperiencesAnalytics({});
      }
    });
    return () => {
      isCurrent = false;
    };
  }, [
    canViewAnalytics,
    getExperienceAnalytics,
    rolloutFlag.ready,
    rolloutFlag.value,
    visibleExperienceIds,
  ]);

  // Only the initial details request participates in readiness. Background refreshes keep the card visible.
  usePageSettled(isExperienceDetailsPending ? undefined : currentSearch?.outcome);

  const value = useMemo(
    () => ({
      experiences,
      visibleExperiences,
      experiencesAnalytics,
      experiencesDetails,
      isExperienceAnalyticsDeferred,
      loadExperienceAnalytics,
      removeExperience,
      updateExperience,
    }),
    [
      experiences,
      visibleExperiences,
      experiencesAnalytics,
      experiencesDetails,
      isExperienceAnalyticsDeferred,
      loadExperienceAnalytics,
      removeExperience,
      updateExperience,
    ],
  );

  return <ExperienceContext.Provider value={value}>{children}</ExperienceContext.Provider>;
};
