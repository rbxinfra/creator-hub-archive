import type { FunctionComponent } from 'react';
import React, { useMemo } from 'react';
import { withTranslation, useTranslation } from '@rbx/intl';
import { useMediaQuery, Button, LaunchIcon } from '@rbx/ui';
import { CreatorType } from '@modules/miscellaneous/common';
import { Carousel, LoadingCarousel } from '@modules/miscellaneous/components';
import useStudio, { EStudioTaskType } from '@modules/miscellaneous/hooks/useStudio';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { creatorHub } from '@modules/miscellaneous/urls';
import { getShowMoreTileData } from '../../constants/tileConstants';
import useExperienceInsights from '../../hooks/useExperienceInsights';
import { useCreator } from '../../providers/CreatorProvider';
import { useExperience, maxExperienceTiles } from '../../providers/ExperienceProvider';
import { captureHomepageEvent, EHomepageSection } from '../../utils/eventUtils';
import Section from '../common/Section';
import SectionHeader from '../common/SectionHeader';
import ExperienceEmptyState from './ExperienceEmptyState';
import ExperienceLoadingTile from './ExperienceLoadingTile';
import ExperienceTile, { type TExperienceTileContextProps } from './ExperienceTile';

const { dashboard } = creatorHub;
const showMoreTile = getShowMoreTileData();

const Experiences: FunctionComponent<React.PropsWithChildren> = () => {
  const { context } = useCreator();
  const { translate } = useTranslation();
  const {
    visibleExperiences,
    experiencesAnalytics,
    experiencesDetails,
    removeExperience,
    updateExperience,
    isExperienceAnalyticsDeferred,
    loadExperienceAnalytics,
  } = useExperience();
  const { open, dialog, isCompatible } = useStudio();
  const isSm = useMediaQuery((theme) => theme.breakpoints.down('Large'));

  const parsedGroupId = context.type === CreatorType.Group ? context.id : undefined;

  const visibleAnalytics = useMemo(() => {
    if (!experiencesAnalytics || !visibleExperiences) {
      return null;
    }
    const visibleIds = new Set(visibleExperiences.map((exp) => exp.id));
    return Object.fromEntries(
      Object.entries(experiencesAnalytics).filter(([id]) => visibleIds.has(Number(id))),
    );
  }, [experiencesAnalytics, visibleExperiences]);

  const experienceInsights = useExperienceInsights(visibleAnalytics);

  const renderContent = useMemo(() => {
    if (visibleExperiences === null) {
      return (
        <LoadingCarousel>
          {Array.from({ length: maxExperienceTiles }).map((_, id) => (
            // eslint-disable-next-line react/no-array-index-key -- NOTE(jcountryman, 03/06/24): Not important since this are throwaway components that do not have a true lifecycle in application
            <ExperienceLoadingTile key={id} />
          ))}
        </LoadingCarousel>
      );
    }

    const getTileProps = (id: number | undefined): TExperienceTileContextProps => ({
      analytics: id === undefined ? undefined : experiencesAnalytics?.[id],
      concurrentUserCount: id === undefined ? undefined : experiencesDetails?.[id]?.playing,
      concurrentUserCountUpdatedAt:
        id === undefined ? undefined : experiencesDetails?.[id]?.fetchedAt,
      removeExperience,
      updateExperience,
      isExperienceAnalyticsDeferred,
      loadExperienceAnalytics,
    });

    if (visibleExperiences.length <= 1) {
      const [experience] = visibleExperiences;
      return <ExperienceEmptyState data={experience} {...getTileProps(experience?.id)} />;
    }

    return (
      <Carousel
        // V2 hover buttons are absolutely positioned below each card (top: 100%).
        // The carousel's overflowX: scroll forces overflowY: auto, which clips them.
        // paddingBottom reserves space inside the scroll container so buttons aren't clipped;
        // marginBottom collapses that space externally so the section gap stays unchanged.
        contentStyle={{ paddingBottom: 64, marginBottom: -64 }}>
        {[...visibleExperiences, showMoreTile].map((data) => (
          <ExperienceTile
            key={data.id}
            data={data}
            insight={experienceInsights?.[data.id] ?? undefined}
            {...getTileProps(data.id)}
          />
        ))}
      </Carousel>
    );
  }, [
    visibleExperiences,
    experienceInsights,
    experiencesAnalytics,
    experiencesDetails,
    removeExperience,
    updateExperience,
    isExperienceAnalyticsDeferred,
    loadExperienceAnalytics,
  ]);

  return (
    <Section>
      <SectionHeader
        header={translate('Heading.Experiences')}
        viewAllHref={dashboard.getUrl(parsedGroupId)}
        onViewAllClick={() => {
          captureHomepageEvent('clickViewAll', EHomepageSection.Experiences);
        }}
        adornment={
          !isSm &&
          isCompatible && (
            <Button
              onClick={() => {
                open({ task: EStudioTaskType.Default });
              }}
              size='small'
              color='primary'
              variant='outlined'
              endIcon={<LaunchIcon />}>
              {translate('Label.CreateExperience')}
            </Button>
          )
        }
      />
      {renderContent}
      {dialog}
    </Section>
  );
};

export default withTranslation(Experiences, [
  TranslationNamespace.Creations,
  TranslationNamespace.Home,
]);
