import type { FunctionComponent } from 'react';
import React, { useEffect, useMemo } from 'react';
import { withTranslation, useTranslation } from '@rbx/intl';
import { useAuthentication } from '@modules/authentication/providers';
import DeferredAnalyticsRequestBoundary from '@modules/experience-analytics-shared/components/RAQIV2/layout/DeferredAnalyticsRequestBoundary';
import { useAnalyticsRequestEligibility } from '@modules/experience-analytics-shared/context/AnalyticsRequestEligibilityContext';
import { useRAQIV2Client } from '@modules/experience-analytics-shared/context/RAQIV2ClientProvider';
import { CreatorType } from '@modules/miscellaneous/common';
import { Carousel, LoadingCarousel } from '@modules/miscellaneous/components';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { shuffle } from '@modules/miscellaneous/utils';
import type { TNextStepsTopic } from '../../constants/nextStepsConstants';
import { nextStepsTopics } from '../../constants/nextStepsConstants';
import { useCreator } from '../../providers/CreatorProvider';
import { useExperience } from '../../providers/ExperienceProvider';
import Section from '../common/Section';
import SectionHeader from '../common/SectionHeader';
import NextStepsLoadingTile from './NextStepsLoadingTile';
import { NextStepsTile } from './NextStepsTile';

const MinimumDAUFor100DAUTopics = 100;
const MinimumDAUFor10DAUTopics = 10;
const MinimumRobuxFor5KRobuxTopics = 5_000;
const LoadingTileCount = 10;

export const NextStepsContent: FunctionComponent = () => {
  const { user } = useAuthentication();
  const userId = user?.id;
  const { context } = useCreator();
  const isUserCreator = context.type === CreatorType.User;
  const { translate } = useTranslation();
  const { isEligible } = useAnalyticsRequestEligibility();
  const { client } = useRAQIV2Client(false);
  const {
    experiencesAnalytics,
    visibleExperiences,
    isExperienceAnalyticsDeferred,
    loadExperienceAnalytics,
  } = useExperience();
  useEffect(() => {
    if (!isExperienceAnalyticsDeferred || !isEligible || !visibleExperiences?.length) {
      return;
    }

    visibleExperiences.forEach(({ id }) => {
      void loadExperienceAnalytics(id, client).catch(() => undefined);
    });
  }, [
    client,
    isEligible,
    isExperienceAnalyticsDeferred,
    loadExperienceAnalytics,
    visibleExperiences,
  ]);

  const isAnalyticsComplete =
    !isExperienceAnalyticsDeferred ||
    (visibleExperiences !== null &&
      experiencesAnalytics !== null &&
      visibleExperiences.every(({ id }) => id in experiencesAnalytics));

  const totalRobux = useMemo(() => {
    return Object.values(experiencesAnalytics ?? []).reduce((acc, curr) => {
      return acc + (curr?.robux?.newValue ?? 0);
    }, 0);
  }, [experiencesAnalytics]);

  const totalDAU = useMemo(() => {
    return Object.values(experiencesAnalytics ?? []).reduce((acc, curr) => {
      return acc + (curr?.dailyActiveUser?.newValue ?? 0);
    }, 0);
  }, [experiencesAnalytics]);

  const cards = useMemo<TNextStepsTopic[] | null>(() => {
    if (!isAnalyticsComplete) {
      return null;
    }

    try {
      // oxlint-disable-next-line react/purity -- the shuffle seed only needs the current day, and the memo recomputes when analytics change
      const date = new Date();
      let shuffledTopics = shuffle(nextStepsTopics, `${userId ?? 0}${date.getDate()}`);
      if (!isUserCreator) {
        shuffledTopics = shuffledTopics.filter(({ userOnly }) => !userOnly);
      }
      if (totalDAU < MinimumDAUFor100DAUTopics) {
        shuffledTopics = shuffledTopics.filter((topic) => topic.requirement !== '100DAU');
      }
      if (totalDAU < MinimumDAUFor10DAUTopics) {
        shuffledTopics = shuffledTopics.filter((topic) => topic.requirement !== '10DAU');
      }
      if (totalRobux < MinimumRobuxFor5KRobuxTopics) {
        shuffledTopics = shuffledTopics.filter((topic) => topic.requirement !== '5KROBUX');
      }
      return shuffledTopics;
    } catch {
      return [];
    }
  }, [isAnalyticsComplete, isUserCreator, totalDAU, totalRobux, userId]);

  if (cards?.length === 0) {
    return null;
  }

  return (
    <Section>
      <SectionHeader header={translate('Heading.NextSteps')} />
      {cards === null ? (
        <LoadingCarousel>
          {Array.from({ length: LoadingTileCount }, (_, id) => (
            <NextStepsLoadingTile key={id} />
          ))}
        </LoadingCarousel>
      ) : (
        <Carousel>
          {cards.map((data) => (
            <NextStepsTile key={data.id} data={data} />
          ))}
        </Carousel>
      )}
    </Section>
  );
};

const NextSteps: FunctionComponent = () => (
  <DeferredAnalyticsRequestBoundary>
    <NextStepsContent />
  </DeferredAnalyticsRequestBoundary>
);

export default withTranslation(NextSteps, [TranslationNamespace.Home]);
