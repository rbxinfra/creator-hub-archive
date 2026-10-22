import { useQuery } from '@tanstack/react-query';
import atfsApiClient from '@modules/clients/assetTextFilterSettings';
import { getUniverseChatUniverseSettings } from '@modules/clients/universeChatApi';
import type AtfsCommunicationSetting from '../AtfsCommunicationSetting';

export type CommunicationSettingsData = {
  communicationSetting: AtfsCommunicationSetting;
  showCrossServerChatSetting: boolean;
  crossServerChatEnabled: boolean | undefined;
};

export const getCommunicationSettingsQueryKey = (universeId: string) =>
  ['communicationSettings', universeId] as const;

const fetchCommunicationSettings = async (
  universeId: string,
): Promise<CommunicationSettingsData> => {
  const atfsResponse = await atfsApiClient.getUniverseSettings(universeId);
  // Cross-server chat is optional, so a universe-chat failure hides that setting instead of
  // failing the whole page.
  const universeChatResponse = await getUniverseChatUniverseSettings(universeId).catch(() => null);
  const showCrossServerChatSetting =
    universeChatResponse?.isEligibleToSeeGlobalChatSetting === true;
  return {
    communicationSetting: { category: 'Profanity', optedOut: atfsResponse.Profanity },
    showCrossServerChatSetting,
    crossServerChatEnabled: showCrossServerChatSetting
      ? universeChatResponse?.globalChatStatus === 'Enabled'
      : undefined,
  };
};

const useCommunicationSettingsQuery = (universeId: string) =>
  useQuery({
    queryKey: getCommunicationSettingsQueryKey(universeId),
    queryFn: () => fetchCommunicationSettings(universeId),
    enabled: universeId !== '',
  });

export default useCommunicationSettingsQuery;
