import type { FC, ReactNode } from 'react';
import { useFlag } from '@rbx/flags';
import { withTranslation } from '@rbx/intl';
import {
  isAnalyticsAssistantChatEnabled,
  isAnalyticsAssistantChatHistoryEnabled,
  isAnalyticsAssistantSummaryReportChatEnabled,
} from '@generated/flags/creatorAnalytics';
import ConversationHistorySidebarContainer from '@modules/analytics-assistant/components/history/ConversationHistorySidebarContainer';
import { useAnalyticsExperiencePermissions } from '@modules/experience-analytics-shared/hooks/useAnalyticsPermissions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGame } from '@modules/providers/game/GameProvider';

export const useAnalyticsAssistantHistoryAccess = (requireSummaryReportChat = false) => {
  const { gameDetails } = useCurrentGame();
  const universeId = gameDetails?.id ?? 0;
  const chatFlag = useFlag(isAnalyticsAssistantChatEnabled);
  const historyFlag = useFlag(isAnalyticsAssistantChatHistoryEnabled);
  const reportChatFlag = useFlag(isAnalyticsAssistantSummaryReportChatEnabled);
  const { userCanViewAnalyticsForUniverse } = useAnalyticsExperiencePermissions(universeId);

  const isHistoryLayoutEnabled =
    !requireSummaryReportChat || (reportChatFlag.ready && reportChatFlag.value);
  const canViewHistory =
    isHistoryLayoutEnabled &&
    chatFlag.ready &&
    chatFlag.value &&
    historyFlag.ready &&
    historyFlag.value &&
    userCanViewAnalyticsForUniverse &&
    universeId > 0;
  return { universeId, canViewHistory, isHistoryLayoutEnabled };
};

const AnalyticsAssistantHistoryRail: FC<{
  fallback: ReactNode;
  requireSummaryReportChat?: boolean;
}> = ({ fallback, requireSummaryReportChat }) => {
  const { universeId, canViewHistory } =
    useAnalyticsAssistantHistoryAccess(requireSummaryReportChat);
  return canViewHistory ? (
    <ConversationHistorySidebarContainer key={universeId} universeId={universeId} />
  ) : (
    fallback
  );
};

export default withTranslation(AnalyticsAssistantHistoryRail, [
  TranslationNamespace.AnalyticsAssistant,
  TranslationNamespace.Analytics,
  TranslationNamespace.Controls,
]);
