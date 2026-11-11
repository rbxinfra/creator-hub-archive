import type { FunctionComponent } from 'react';
import React, { useEffect, useState, useMemo } from 'react';
import { withTranslation, useTranslation } from '@rbx/intl';
import { useAuthentication } from '@modules/authentication/providers';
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
import NextStepTile from './NextStepsTile';

const NextSteps: FunctionComponent<React.PropsWithChildren> = () => {
  const { user } = useAuthentication();
  const { context } = useCreator();
  const { translate } = useTranslation();
  const { experiencesAnalytics } = useExperience();
  const [cards, setCards] = useState<TNextStepsTopic[] | null>(null);
  const visibleCards = cards?.filter(
    ({ userOnly }) => !userOnly || context.type === CreatorType.User,
  );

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

  useEffect(() => {
    const loadData = async () => {
      try {
        const date = new Date();
        let shuffledTopics = shuffle(nextStepsTopics, `${user?.id ?? 0}${date.getDate()}`);
        if (totalDAU < 100) {
          shuffledTopics = shuffledTopics.filter((topic) => topic.requirement !== '100DAU');
        }
        if (totalDAU < 10) {
          shuffledTopics = shuffledTopics.filter((topic) => topic.requirement !== '10DAU');
        }
        if (totalRobux < 5000) {
          shuffledTopics = shuffledTopics.filter((topic) => topic.requirement !== '5KROBUX');
        }
        setCards(shuffledTopics);
      } catch {
        setCards([]);
      }
    };
    void loadData();
  }, [totalDAU, totalRobux, user?.id]);

  if (visibleCards?.length === 0) {
    return null;
  }

  return (
    <Section>
      <SectionHeader header={translate('Heading.NextSteps')} />
      {visibleCards === undefined ? (
        <LoadingCarousel>
          {Array.from({ length: 10 }, (_, id) => (
            <NextStepsLoadingTile key={id} />
          ))}
        </LoadingCarousel>
      ) : (
        <Carousel>
          {visibleCards.map((data) => (
            <NextStepTile key={data.id} data={data} />
          ))}
        </Carousel>
      )}
    </Section>
  );
};

export default withTranslation(NextSteps, [TranslationNamespace.Home]);
