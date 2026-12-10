import type { FC, KeyboardEvent, PropsWithChildren } from 'react';
import { useCallback, useState } from 'react';
import {
  Button,
  EducationalTooltip,
  EducationalTooltipBody,
  EducationalTooltipContent,
  EducationalTooltipCustomFooter,
  EducationalTooltipDescription,
  EducationalTooltipTitle,
  EducationalTooltipTrigger,
  IconButton,
} from '@rbx/foundation-ui';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { OnboardingFeatureKey } from '@modules/experience-analytics-shared/constants/onboardingTipsConfigs';
import useOnboardingTipsEligibility from '@modules/experience-analytics-shared/hooks/useOnboardingTipsEligibility';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

const featureKey = OnboardingFeatureKey.CreatorHubAnalyticsSummaryReportChat;

// This tip opens automatically; leave focus on the page or question input.
const preventAutoFocus = (event: Event) => event.preventDefault();

const SummaryReportChatOnboarding: FC<PropsWithChildren> = ({ children }) => {
  const { translate } = useRAQIV2TranslationDependencies();
  const { featureOnboardingEligibilityRecord, revokeOnboardingTipsEligibility } =
    useOnboardingTipsEligibility(featureKey);
  const [dismissed, setDismissed] = useState(false);
  const isOpen = !dismissed && (featureOnboardingEligibilityRecord.get(featureKey) ?? false);

  const handleDismiss = useCallback(() => {
    setDismissed(true);
    // Keep the tip closed even if saving its dismissal fails.
    void revokeOnboardingTipsEligibility(featureKey).catch(() => undefined);
  }, [revokeOnboardingTipsEligibility]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (isOpen && event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        handleDismiss();
      }
    },
    [handleDismiss, isOpen],
  );

  return (
    // Capture Escape from the composer and the portaled tip; ignore outside clicks.
    <div onKeyDownCapture={handleKeyDown}>
      <EducationalTooltip open={isOpen}>
        <div className='relative width-full'>
          {/* A narrow anchor keeps the beak visible when the input is wider than the tooltip. */}
          <EducationalTooltipTrigger asChild>
            <span
              aria-hidden
              className='absolute [top:0] [left:0] width-1200 height-full pointer-events-none'
            />
          </EducationalTooltipTrigger>
          <div>{children}</div>
        </div>
        <EducationalTooltipContent position='top-start' onOpenAutoFocus={preventAutoFocus}>
          <div className='absolute top-[var(--size-50)] right-[var(--size-100)]'>
            <IconButton
              icon='icon-regular-x'
              ariaLabel={translate(translationKey('Action.Close', TranslationNamespace.Analytics))}
              variant='Utility'
              size='Medium'
              isCircular
              onClick={handleDismiss}
            />
          </div>
          <EducationalTooltipBody className='padding-right-[var(--size-1100)]'>
            <EducationalTooltipTitle>
              {translate(
                translationKey('Heading.ChatFromInsight', TranslationNamespace.AnalyticsAssistant),
              )}
            </EducationalTooltipTitle>
            <EducationalTooltipDescription>
              {translate(
                translationKey(
                  'Description.ChatFromInsight',
                  TranslationNamespace.AnalyticsAssistant,
                ),
              )}
            </EducationalTooltipDescription>
          </EducationalTooltipBody>
          <EducationalTooltipCustomFooter className='flex justify-end padding-top-none'>
            <Button variant='Emphasis' size='Small' onClick={handleDismiss}>
              {translate(translationKey('Action.Done', TranslationNamespace.Controls))}
            </Button>
          </EducationalTooltipCustomFooter>
        </EducationalTooltipContent>
      </EducationalTooltip>
    </div>
  );
};

export default SummaryReportChatOnboarding;
