import { useQuery } from '@tanstack/react-query';
import { SearchCreatorType } from '@rbx/client-universes-api/v1';
import { useAuthentication } from '@modules/authentication/providers';
import { IXPLayers } from '@modules/clients/ixpExperiments';
import type { UniversePermissions } from '@modules/clients/universePermissions';
import type CreationData from '@modules/creations/common/interfaces/CreationData';
import { useIXPParameters } from '@modules/miscellaneous/hooks';
import { useGroups } from '@modules/providers/groups/GroupsProvider';
import { useGroupPermissionFetchers } from '@modules/react-query/groups/resolvedPermissionsQueries';
import {
  canAccessDevExO18LandingPage,
  type DevExO18ExperienceOption,
} from './utils/devExO18PageAccess';
import loadAllMyExperiences from './utils/loadAllMyExperiences';

const STALE_TIME_MS = 5 * 60 * 1000;

export const devExO18SelectableExperiencesQueryKey = (
  creatorType: SearchCreatorType,
  creatorTargetId: number | undefined,
  enableAudiencesReplacement: boolean,
) =>
  [
    'devExO18SelectableExperiences',
    creatorType,
    creatorTargetId,
    enableAudiencesReplacement,
  ] as const;

async function toSelectableOptions(
  experiences: CreationData[],
  fetchUniversePermissions: ReturnType<
    typeof useGroupPermissionFetchers
  >['fetchUniversePermissions'],
): Promise<DevExO18ExperienceOption[]> {
  const permissionResults = await Promise.all(
    experiences.map(async (experience) => {
      const universeId = experience.universeId;
      if (universeId == null || experience.name == null) {
        return null;
      }

      let permissions: UniversePermissions | undefined;
      try {
        permissions = await fetchUniversePermissions(universeId);
      } catch {
        return null;
      }

      if (!canAccessDevExO18LandingPage(permissions)) {
        return null;
      }

      return {
        universeId,
        name: experience.name,
      };
    }),
  );

  return permissionResults.filter((option): option is DevExO18ExperienceOption => option != null);
}

function useDevExO18SelectableExperiences() {
  const { fetchUniversePermissions } = useGroupPermissionFetchers();
  const { user } = useAuthentication();
  const { currentGroup, isFetched: isGroupsFetched } = useGroups();
  const userId = user?.id;
  const currentGroupId = currentGroup?.id;
  const creatorType = currentGroupId != null ? SearchCreatorType.Group : SearchCreatorType.User;
  const creatorTargetId = currentGroupId ?? userId;
  const { isFetched: isIxpFetched, params: ixpParams } = useIXPParameters(
    IXPLayers.CreatorHubCreationsPermission,
  );
  const enableAudiencesReplacement = ixpParams.enableAudiencesReplacement ?? false;

  return useQuery({
    queryKey: devExO18SelectableExperiencesQueryKey(
      creatorType,
      creatorTargetId,
      enableAudiencesReplacement,
    ),
    queryFn: async () => {
      if (creatorTargetId == null) {
        return [];
      }
      const experiences = await loadAllMyExperiences(
        creatorType,
        creatorTargetId,
        enableAudiencesReplacement,
      );
      return toSelectableOptions(experiences, fetchUniversePermissions);
    },
    enabled: creatorTargetId != null && isGroupsFetched && isIxpFetched,
    staleTime: STALE_TIME_MS,
  });
}

export default useDevExO18SelectableExperiences;
