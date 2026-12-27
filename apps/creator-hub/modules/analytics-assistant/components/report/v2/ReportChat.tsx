import type { FC } from 'react';
import { useRef, useState } from 'react';
import { useFlag } from '@rbx/flags';
import { withTranslation } from '@rbx/intl';
import {
  isAnalyticsAssistantChatEnabled,
  isAnalyticsAssistantSummaryReportChatEnabled,
} from '@generated/flags/creatorAnalytics';
import AIChatInput from '@modules/ai-chat/components/chat/AIChatInput';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useAnalyticsExperiencePermissions } from '@modules/experience-analytics-shared/hooks/useAnalyticsPermissions';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { ReportContextType } from '@modules/react-query/analyticsAssistant/analyticsAssistantRequests';
import { useStartReportChat } from '@modules/react-query/analyticsAssistant/useStartReportChat';
import { AssistantClickEventName, logAssistantEvent } from '../../../utils/AssistantLogger';
import SummaryReportChatOnboarding from './SummaryReportChatOnboarding';

const ReportChat: FC<{
  universeId: number;
  insightId: string;
  contextType: ReportContextType;
}> = ({ universeId, insightId, contextType }) => {
  const chat = useFlag(isAnalyticsAssistantChatEnabled);
  const reportChat = useFlag(isAnalyticsAssistantSummaryReportChatEnabled);
  const { userCanViewAnalyticsForUniverse } = useAnalyticsExperiencePermissions(universeId);
  const { translate } = useRAQIV2TranslationDependencies();
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const [question, setQuestion] = useState('');
  const submitting = useRef(false);
  const startChat = useStartReportChat(universeId, insightId, contextType);

  if (
    !chat.ready ||
    !chat.value ||
    !reportChat.ready ||
    !reportChat.value ||
    !userCanViewAnalyticsForUniverse
  ) {
    return null;
  }

  const handleSend = () => {
    const text = question.trim();
    if (text && !submitting.current) {
      submitting.current = true;
      logAssistantEvent(unifiedLogger, AssistantClickEventName.AssistantReportChatSubmit, {
        universeId,
        insightId,
      });
      startChat.mutate(text, {
        onSettled: () => {
          submitting.current = false;
        },
      });
    }
  };

  return (
    <div
      className='flex flex-col shrink-0 gap-small padding-top-small width-full'
      aria-busy={startChat.isPending}>
      <SummaryReportChatOnboarding>
        <AIChatInput
          embedded
          inputValue={question}
          onInputChange={setQuestion}
          onSend={handleSend}
          isLoading={false}
          isDisabled={startChat.isPending}
          placeholder={translate(
            translationKey('Placeholder.AskAssistant', TranslationNamespace.AnalyticsAssistant),
          )}
        />
      </SummaryReportChatOnboarding>
      {startChat.isError && (
        <p role='alert' className='margin-none text-body-small content-emphasis'>
          {translate(
            translationKey('Message.AIChat.GenericError', TranslationNamespace.AnalyticsAssistant),
          )}
        </p>
      )}
    </div>
  );
};

export default withTranslation(ReportChat, [
  TranslationNamespace.AnalyticsAssistant,
  TranslationNamespace.Analytics,
  TranslationNamespace.Controls,
]);
