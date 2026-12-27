import type { FC } from 'react';
import { useSyncExternalStore } from 'react';
import { Skeleton, VisuallyHidden } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { useExploreModeSidebarCollapsed } from '../sidebar/useCollapseNux';

// One block per configurator control group (source, chart type, granularity,
// breakdown, overlays) so the rail lands at roughly its real height and the
// swap to the live sidebar doesn't jump the page.
const configuratorControlKeys = [
  'source',
  'chart-type',
  'granularity',
  'breakdown',
  'overlays',
] as const;

// ExploreModeSidebarPage uses a configuration sheet at widths up to 600px.
const railClassName =
  'flex flex-col gap-large width-[350px] min-width-[260px] shrink [@media(max-width:600px)]:hidden';

// Approximate the width of the loaded controls and reserve space for the chart.
const subtitleWidth = 320;
const primaryActionWidth = 104;
const secondaryActionWidth = 88;
const configuratorLabelWidth = 120;
const dateRangeWidth = 220;
const chartFiltersWidth = 120;
const chartHeight = 450;

const subscribeToHydration = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

/**
 * Placeholder for the Explore Mode route while the universe resource and its
 * contextual feature flags resolve and the page chunk streams in. Renders no
 * flag-dependent content, so it can paint before any flag has settled.
 */
const ExploreModePageSkeleton: FC = () => {
  const { translate } = useTranslationWrapper(useTranslation());
  const [isSidebarCollapsed] = useExploreModeSidebarCollapsed();
  // The stored preference can differ from the server default during hydration.
  const hydrated = useSyncExternalStore(subscribeToHydration, getClientSnapshot, getServerSnapshot);

  return (
    <div className='flex flex-col gap-medium' data-testid='explore-mode-page-skeleton'>
      <VisuallyHidden asChild>
        <progress
          aria-label={translate(translationKey('Label.Loading', TranslationNamespace.Creations))}
        />
      </VisuallyHidden>
      <div className='flex flex-col gap-medium medium:flex-row medium:items-center medium:justify-between'>
        <Skeleton variant='Text' width={subtitleWidth} height={20} className='max-width-full' />
        <div className='flex flex-row wrap gap-small'>
          <Skeleton width={primaryActionWidth} height={36} />
          <Skeleton width={secondaryActionWidth} height={36} />
        </div>
      </div>
      <div className='flex flex-row gap-large min-height-0'>
        {(!hydrated || !isSidebarCollapsed) && (
          <div className={railClassName} data-testid='explore-mode-configurator-skeleton'>
            {configuratorControlKeys.map((controlKey) => (
              <div key={controlKey} className='flex flex-col gap-xsmall'>
                <Skeleton variant='Text' width={configuratorLabelWidth} height={16} />
                <Skeleton height={36} />
              </div>
            ))}
          </div>
        )}
        <div className='flex flex-col gap-medium min-width-0 [flex:1_1_300px]'>
          <div className='flex flex-row wrap gap-medium'>
            <Skeleton width={dateRangeWidth} height={36} className='max-width-full' />
            <Skeleton width={chartFiltersWidth} height={36} className='max-width-full' />
          </div>
          <Skeleton height={chartHeight} />
        </div>
      </div>
    </div>
  );
};

export default ExploreModePageSkeleton;
