import { CreatorType } from '@modules/miscellaneous/common';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import { useGetGroupInfo } from '@modules/react-query/groupMembers';

// Get experience owner ID for Early Testers table
const useExperienceOwnerId = (): number | undefined => {
  const { gameDetails } = useCurrentGame();
  const creator = gameDetails?.creator;
  const isGroupOwned = creator?.type === CreatorType.Group;

  const { data: groupInfo } = useGetGroupInfo(isGroupOwned ? String(creator?.id) : undefined);

  if (isGroupOwned) {
    return groupInfo?.ownerId;
  }

  return creator?.id ?? undefined;
};

export default useExperienceOwnerId;
