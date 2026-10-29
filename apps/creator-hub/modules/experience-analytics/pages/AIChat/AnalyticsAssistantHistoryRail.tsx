import type { FC, ReactNode } from 'react';
import { useRouter } from 'next/router';
import { useFlag } from '@rbx/flags';
import { withTranslation } from '@rbx/intl';
import {
  isAnalyticsAssistantChatEnabled,
  isAnalyticsAssistantChatHistoryEnabled,
} from '@generated/flags/creatorAnalytics';
import ConversationHistorySidebarContainer from '@modules/analytics-assistant/components/history/ConversationHistorySidebarContainer';
import AnalyticsQueryParams from '@modules/charts-generic/enums/AnalyticsQueryParams';
import { useAnalyticsExperiencePermissions } from '@modules/experience-analytics-shared/hooks/useAnalyticsPermissions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGame } from '@modules/providers/game/GameProvider';

const AnalyticsAssistantHistoryRail: FC<{ fallback: ReactNode }> = ({ fallback }) => {
  const { query } = useRouter();
  const { gameDetails } = useCurrentGame();
  const universeId = gameDetails?.id ?? 0;
  const chatFlag = useFlag(isAnalyticsAssistantChatEnabled);
  const historyFlag = useFlag(isAnalyticsAssistantChatHistoryEnabled);
  const { userCanViewAnalyticsForUniverse } = useAnalyticsExperiencePermissions(universeId);

  if (
    !chatFlag.ready ||
    !chatFlag.value ||
    !historyFlag.ready ||
    !historyFlag.value ||
    !userCanViewAnalyticsForUniverse ||
    universeId <= 0
  ) {
    return fallback;
  }

  const conversationId = query[AnalyticsQueryParams.ConversationId];
  return (
    <ConversationHistorySidebarContainer
      key={universeId}
      activeConversationId={Array.isArray(conversationId) ? conversationId[0] : conversationId}
      universeId={universeId}
    />
  );
};

export default withTranslation(AnalyticsAssistantHistoryRail, [
  TranslationNamespace.AnalyticsAssistant,
  TranslationNamespace.Analytics,
  TranslationNamespace.Controls,
]);
