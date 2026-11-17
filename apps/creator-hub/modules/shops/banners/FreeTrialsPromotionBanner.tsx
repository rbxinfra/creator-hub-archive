import { memo, useCallback, useRef } from 'react';
import NextLink from 'next/link';
import { Button } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useImpressionObserver from '@modules/charts-generic/charts/hooks/useImpressionObserver';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dashboard, docs } from '@modules/miscellaneous/urls/creatorHub';
import PromotionBanner from '@modules/monetization-shared/promotion-banner/PromotionBanner';
import { useShopFreeTrialsNewBadge } from '../hooks/useShopFreeTrialsNewBadge';
import { useFreeTrialsPromotionBanner } from './useFreeTrialsPromotionBanner';

// Temporary for now until we finalize
const LEARN_MORE_HREF = docs.getPersonalizedShopsMonetizationUrl();

const TRIAL_PICTOGRAM_SCALE = 0.88;

function FreeTrialsPromotionBanner({
  universeId,
  className,
}: {
  universeId: number;
  className?: string;
}) {
  const { translateWithNamespace } = useTranslation();
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const { isOpen, close } = useFreeTrialsPromotionBanner(universeId);
  const { dismiss: dismissFreeTrialsNewBadge } = useShopFreeTrialsNewBadge(universeId);

  const handleTurnOnFreeTrials = useCallback(() => {
    dismissFreeTrialsNewBadge();
    unifiedLogger.logClickEvent({
      eventName: 'analytics/banner/FreeTrialsPromotionBannerClick',
      parameters: {
        universe_id: universeId.toString(),
        action: 'primary',
      },
    });
  }, [dismissFreeTrialsNewBadge, unifiedLogger, universeId]);

  const handleLearnMore = useCallback(() => {
    unifiedLogger.logClickEvent({
      eventName: 'analytics/banner/FreeTrialsPromotionBannerClick',
      parameters: {
        universe_id: universeId.toString(),
        action: 'secondary',
      },
    });
  }, [unifiedLogger, universeId]);

  const handleDismissBanner = useCallback(() => {
    close();
    unifiedLogger.logClickEvent({
      eventName: 'analytics/banner/FreeTrialsPromotionBannerClick',
      parameters: {
        universe_id: universeId.toString(),
        action: 'dismiss',
      },
    });
  }, [close, unifiedLogger, universeId]);

  const bannerRef = useRef<HTMLDivElement>(null);

  const sendImpressionEvent = useCallback(() => {
    unifiedLogger.logImpressionEvent({
      eventName: 'analytics/banner/FreeTrialsPromotionBannerImpression',
      parameters: {
        universe_id: universeId.toString(),
      },
    });
  }, [unifiedLogger, universeId]);

  useImpressionObserver(bannerRef, sendImpressionEvent);

  if (!isOpen) {
    return null;
  }

  return (
    <PromotionBanner
      ref={bannerRef}
      title={translateWithNamespace(
        TranslationNamespace.ProductTrials,
        'Heading.FreeTrialsPromotionBanner',
      )}
      description={translateWithNamespace(
        TranslationNamespace.ProductTrials,
        'Description.FreeTrialsPromotionBanner',
      )}
      primary={
        <Button asChild variant='Emphasis' size='Medium'>
          <NextLink
            href={dashboard.getPersonalizedShopsUrl(universeId, 'free-trials')}
            onClick={handleTurnOnFreeTrials}>
            {translateWithNamespace(TranslationNamespace.ProductTrials, 'Action.TurnOnFreeTrials')}
          </NextLink>
        </Button>
      }
      secondary={
        <Button asChild variant='Utility' size='Medium'>
          <NextLink href={LEARN_MORE_HREF} target='_blank' onClick={handleLearnMore}>
            {translateWithNamespace(TranslationNamespace.PersonalizedShop, 'Action.LearnMore')}
          </NextLink>
        </Button>
      }
      onClose={handleDismissBanner}
      closeLabel={translateWithNamespace(TranslationNamespace.PersonalizedShop, 'Action.Close')}
      illustration={{ pictogram: 'trial', scale: TRIAL_PICTOGRAM_SCALE }}
      className={className}
    />
  );
}

export default withTranslation(memo(FreeTrialsPromotionBanner), [
  TranslationNamespace.PersonalizedShop,
  TranslationNamespace.ProductTrials,
]);
