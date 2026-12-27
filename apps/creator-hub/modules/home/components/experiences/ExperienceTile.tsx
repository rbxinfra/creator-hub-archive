import type { FunctionComponent } from 'react';
import React, { memo, useEffect } from 'react';
import { withTranslation, useTranslation } from '@rbx/intl';
import DeferredAnalyticsRequestBoundary from '@modules/experience-analytics-shared/components/RAQIV2/layout/DeferredAnalyticsRequestBoundary';
import { useAnalyticsRequestEligibility } from '@modules/experience-analytics-shared/context/AnalyticsRequestEligibilityContext';
import { useRAQIV2Client } from '@modules/experience-analytics-shared/context/RAQIV2ClientProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { creatorHub } from '@modules/miscellaneous/urls';
import type { TShowMoreTile } from '../../constants/tileConstants';
import { ExperienceWithAnalyticsTileSize } from '../../constants/tileConstants';
import type { TExperienceContext } from '../../providers/ExperienceProvider';
import { captureHomepageEvent, EHomepageSection } from '../../utils/eventUtils';
import ShowMoreCard from '../common/ShowMoreCard';
import ExperienceDataTileV2, {
  type TExperienceDataTileContextProps,
  type TExperienceDataTileV2Props,
} from './ExperienceDataTileV2';

const { dashboard } = creatorHub;

// Passed as props, like the data tile's context values, so the memoized tile does not subscribe to
// the whole experience context.
type TExperienceAnalyticsDeferralProps = Partial<
  Pick<TExperienceContext, 'isExperienceAnalyticsDeferred' | 'loadExperienceAnalytics'>
>;

export type TExperienceTileContextProps = TExperienceDataTileContextProps &
  TExperienceAnalyticsDeferralProps;

type TExperienceTileProps = Omit<TExperienceDataTileV2Props, 'data'> &
  TExperienceAnalyticsDeferralProps & {
    data: TExperienceDataTileV2Props['data'] | TShowMoreTile;
  };

const isShowMore = (data: TExperienceTileProps['data']): data is TShowMoreTile =>
  'type' in data && data.type === 'showMore';

const ExperienceAnalyticsLoader: FunctionComponent<
  Pick<TExperienceContext, 'loadExperienceAnalytics'> & { universeId: number }
> = ({ universeId, loadExperienceAnalytics }) => {
  const { isEligible } = useAnalyticsRequestEligibility();
  const { client } = useRAQIV2Client(false);

  useEffect(() => {
    if (!isEligible) {
      return undefined;
    }

    void loadExperienceAnalytics(universeId, client).catch(() => undefined);
    return undefined;
  }, [client, isEligible, loadExperienceAnalytics, universeId]);

  return null;
};

const ExperienceTile: FunctionComponent<React.PropsWithChildren<TExperienceTileProps>> = ({
  data,
  isExperienceAnalyticsDeferred = false,
  loadExperienceAnalytics,
  ...tileProps
}) => {
  const { translate } = useTranslation();
  if (isShowMore(data)) {
    return (
      <ShowMoreCard
        onClick={() => captureHomepageEvent('clickTileViewAll', EHomepageSection.Experiences)}
        url={dashboard.getUrl()}
        width={ExperienceWithAnalyticsTileSize.small.width}
        isV2
        headerText={translate('Action.ViewAllExperiences')}
        descriptionText={translate('Action.ManageCreationsDashboard')}
      />
    );
  }
  const content = <ExperienceDataTileV2 data={data} {...tileProps} />;

  if (!isExperienceAnalyticsDeferred || !loadExperienceAnalytics) {
    return content;
  }

  return (
    // IntersectionObserver measures the boundary before the tile paints; reserve the tile's
    // eventual width so horizontally clipped carousel items remain outside the viewport.
    <div className='width-[250px]'>
      <DeferredAnalyticsRequestBoundary>
        <ExperienceAnalyticsLoader
          universeId={data.id}
          loadExperienceAnalytics={loadExperienceAnalytics}
        />
        {content}
      </DeferredAnalyticsRequestBoundary>
    </div>
  );
};

export default memo(withTranslation(ExperienceTile, [TranslationNamespace.Home]));
