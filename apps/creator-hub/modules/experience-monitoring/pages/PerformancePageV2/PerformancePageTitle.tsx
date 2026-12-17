import { useState } from 'react';
import { useFlag } from '@rbx/flags';
import { Button } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { isAnalyticsAssistantChatEnabled } from '@generated/flags/creatorAnalytics';
import useStartAssistantQuestion from '@modules/analytics-assistant/hooks/useStartAssistantQuestion';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { analyticsPerformanceNavigationItem } from '@modules/charts-generic/constants/analyticsNavigationItems';
import AnalyticsQueryParams from '@modules/charts-generic/enums/AnalyticsQueryParams';
import { useAnalyticsExperiencePermissions } from '@modules/experience-analytics-shared/hooks/useAnalyticsPermissions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGame } from '@modules/providers/game/GameProvider';

function PerformanceAssistantAction({ universeId }: { universeId: number }) {
  const chat = useFlag(isAnalyticsAssistantChatEnabled);
  const { userCanViewAnalyticsForUniverse, experienceHasPerformanceMonitoringAccess } =
    useAnalyticsExperiencePermissions(universeId);
  const { ready, translate } = useTranslationWrapper(useTranslation());
  const startQuestion = useStartAssistantQuestion(universeId);
  const [status, setStatus] = useState<'idle' | 'opening' | 'error'>('idle');

  if (
    !ready ||
    !chat.ready ||
    !chat.value ||
    !userCanViewAnalyticsForUniverse ||
    !experienceHasPerformanceMonitoringAccess
  ) {
    return null;
  }

  const label = translate(
    translationKey('Action.AnalyzeWithAnalyticsAgent', TranslationNamespace.AnalyticsAssistant),
  );
  const question = translate(
    translationKey('Question.PerformanceComparison', TranslationNamespace.AnalyticsAssistant),
  );
  if (!label || !question) {
    return null;
  }

  const analyzePerformance = async () => {
    if (status === 'opening') {
      return;
    }
    setStatus('opening');
    if (!(await startQuestion(question, AnalyticsQueryParams.PerformanceQuestionId))) {
      setStatus('error');
    }
  };

  return (
    <div>
      <Button
        variant='Emphasis'
        size='Medium'
        icon='icon-regular-nebula'
        onClick={analyzePerformance}
        isDisabled={status === 'opening'}>
        {label}
      </Button>
      {status === 'error' && (
        <p role='alert'>
          {translate(
            translationKey('Message.AIChat.GenericError', TranslationNamespace.AnalyticsAssistant),
          )}
        </p>
      )}
    </div>
  );
}

const TranslatedPerformanceAssistantAction = withTranslation(PerformanceAssistantAction, [
  TranslationNamespace.AnalyticsAssistant,
]);

export default function PerformancePageTitle() {
  const { translate } = useTranslation();
  const { gameDetails } = useCurrentGame();
  const universeId = gameDetails?.id ?? 0;
  return (
    <div className='flex wrap items-center justify-between gap-small width-full'>
      <h1 className='text-heading-large margin-none'>
        {translate(analyticsPerformanceNavigationItem.title.key)}
      </h1>
      {universeId > 0 && (
        <TranslatedPerformanceAssistantAction key={universeId} universeId={universeId} />
      )}
    </div>
  );
}
