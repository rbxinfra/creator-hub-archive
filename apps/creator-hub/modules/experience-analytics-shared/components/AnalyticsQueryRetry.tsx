import { useCallback, type MouseEvent } from 'react';
import { Button } from '@rbx/foundation-ui';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { AnalyticsQueryRetryState } from '../hooks/analyticsQueryTypes';
import useRAQIV2TranslationDependencies from '../hooks/useRAQIV2TranslationDependencies';

/** A failed attempt can retain useful data while still offering an explicit retry. */
const AnalyticsQueryRetry = ({
  refresh,
  isRefreshing,
  showMessage = true,
}: AnalyticsQueryRetryState & { showMessage?: boolean }) => {
  const { translate } = useRAQIV2TranslationDependencies();
  const handleRetry = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      // Watchlist tiles link to the experience overview. Retry in place.
      event.preventDefault();
      event.stopPropagation();
      void refresh();
    },
    [refresh],
  );
  return (
    <output className='flex items-center gap-small'>
      {showMessage && (
        <span>
          {translate(translationKey('Message.RequestFailure', TranslationNamespace.Analytics))}
        </span>
      )}
      <Button
        size='Small'
        variant='Utility'
        isLoading={isRefreshing}
        isDisabled={isRefreshing}
        onClick={handleRetry}>
        {translate(translationKey('EmptyState.Action.TryAgain', TranslationNamespace.Analytics))}
      </Button>
    </output>
  );
};

export default AnalyticsQueryRetry;
