import type { FC } from 'react';
import type { DynamicOptionsLoadingProps } from 'next/dynamic';
import { ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';

type PlayerRoutingAnalyticsFailureProps = {
  onRetry?: () => void;
};

/** Takes the place of the Player Routing charts when they can't load or render. */
export const PlayerRoutingAnalyticsFailure: FC<PlayerRoutingAnalyticsFailureProps> = ({
  onRetry,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  return (
    <FailureView
      className='padding-y-xxlarge'
      message={tPendingTranslation(
        "Couldn't load the Player Routing charts.",
        'Message on the Player Routing tab when its analytics charts fail to load. It shows above the routing settings, with a Try again button.',
        translationKey('Message.PlayerRoutingChartsFailedToLoad', TranslationNamespace.Matchmaking),
        undefined,
        { fallbackToEnglishWhenMissing: true },
      )}
      onReload={onRetry}
    />
  );
};

/** Shows while the Player Routing charts' code loads, or the failure if it doesn't. */
export const PlayerRoutingAnalyticsLoading: FC<DynamicOptionsLoadingProps> = ({ error, retry }) => {
  const { translate } = useTranslationWrapper(useTranslation());

  if (error) {
    return <PlayerRoutingAnalyticsFailure onRetry={retry} />;
  }
  return (
    <div className='flex justify-center padding-y-xxlarge'>
      <ProgressCircle
        variant='Indeterminate'
        ariaLabel={translate(translationKey('Label.Loading', TranslationNamespace.Creations))}
      />
    </div>
  );
};
