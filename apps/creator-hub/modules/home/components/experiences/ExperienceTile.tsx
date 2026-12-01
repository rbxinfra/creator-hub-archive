import type { FunctionComponent } from 'react';
import React, { memo } from 'react';
import { withTranslation, useTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { creatorHub } from '@modules/miscellaneous/urls';
import type { TShowMoreTile } from '../../constants/tileConstants';
import { ExperienceWithAnalyticsTileSize } from '../../constants/tileConstants';
import { captureHomepageEvent, EHomepageSection } from '../../utils/eventUtils';
import ShowMoreCard from '../common/ShowMoreCard';
import ExperienceDataTileV2, { type TExperienceDataTileV2Props } from './ExperienceDataTileV2';

const { dashboard } = creatorHub;
type TExperienceTileProps = Omit<TExperienceDataTileV2Props, 'data'> & {
  data: TExperienceDataTileV2Props['data'] | TShowMoreTile;
};

const isShowMore = (data: TExperienceTileProps['data']): data is TShowMoreTile =>
  'type' in data && data.type === 'showMore';
const ExperienceTile: FunctionComponent<React.PropsWithChildren<TExperienceTileProps>> = ({
  data,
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
  return <ExperienceDataTileV2 data={data} {...tileProps} />;
};

export default memo(withTranslation(ExperienceTile, [TranslationNamespace.Home]));
