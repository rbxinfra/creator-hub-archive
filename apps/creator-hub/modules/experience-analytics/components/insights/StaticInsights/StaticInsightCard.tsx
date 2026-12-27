'use memo';

import type { FC, ComponentProps, ComponentType, ReactNode } from 'react';
import { Link } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import {
  Card,
  CardActionArea,
  CardContent,
  Typography,
  Grid,
  Avatar,
  AutorenewIcon,
  RocketLaunchIcon,
  ShareIcon,
  makeStyles,
} from '@rbx/ui';
import { StaticInsightType } from '@modules/clients/analytics/developerAnalyticsAggregations';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import { Flex } from '@modules/miscellaneous/components/Flex';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import InsightAction from './actions/InsightAction';

const useInsightCardStyles = makeStyles()((theme) => ({
  card: {
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: theme.palette.surface[200],
  },
  cardContent: {
    height: '100%',
    padding: 0,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
  },
  header: {
    paddingTop: 8,
    paddingBottom: 12,
    alignItems: 'center',
  },
  actionContainer: {
    width: '100%',
    paddingTop: 12,
  },
}));

const insightIcons: Record<
  StaticInsightType,
  ComponentType<ComponentProps<typeof AutorenewIcon>>
> = {
  [StaticInsightType.OnboardInviteUsers]: ShareIcon,
  [StaticInsightType.OnboardRegularUpdates]: RocketLaunchIcon,
  [StaticInsightType.OnboardImproveCoreLoop]: AutorenewIcon,
};

const namespace = TranslationNamespace.Insights;

type StaticInsightCardProps = {
  insightType: StaticInsightType;
};

const StaticInsightCard: FC<StaticInsightCardProps> = ({ insightType }) => {
  const { translate, translateHTML } = useRAQIV2TranslationDependencies();
  const { translateWithNamespace } = useTranslation();
  const Icon = insightIcons[insightType];
  const {
    classes: { card, cardContent, header, actionContainer },
  } = useInsightCardStyles();

  const contentByType: Record<
    StaticInsightType,
    {
      headerText: ReactNode;
      descriptionText: ReactNode;
      actionText: ReactNode;
      learnMoreHref?: string;
    }
  > = {
    [StaticInsightType.OnboardRegularUpdates]: {
      headerText: translateHTML({ key: 'Header.OnboardRegularUpdates', namespace }),
      descriptionText: translateHTML({ key: 'Description.OnboardRegularUpdates', namespace }),
      actionText: translateHTML({ key: 'Action.AddNow', namespace }),
    },
    [StaticInsightType.OnboardImproveCoreLoop]: {
      headerText: translate({ key: 'Header.OnboardHourlyMetrics', namespace }),
      descriptionText: translate({ key: 'Description.OnboardHourlyMetrics', namespace })
        .split(/(\/rbx-instrument-analytics)/)
        .map((part) =>
          part === '/rbx-instrument-analytics' ? (
            <span key={part} className='text-no-wrap'>
              {part}
            </span>
          ) : (
            part
          ),
        ),
      actionText: translate({ key: 'Action.SetUpAnalyticsInStudio', namespace }),
      learnMoreHref: '/docs/production/analytics/event-types',
    },
    [StaticInsightType.OnboardInviteUsers]: {
      headerText: translateHTML({ key: 'Header.OnboardInviteUsers', namespace }),
      descriptionText: translateHTML({ key: 'Description.OnboardInviteUsers', namespace }),
      actionText: translateHTML({ key: 'Action.CopyLink', namespace }),
    },
  };
  const { headerText, descriptionText, actionText, learnMoreHref } = contentByType[insightType];

  return (
    <Card className={card}>
      <CardActionArea
        component={learnMoreHref ? 'div' : 'button'}
        role={learnMoreHref ? 'presentation' : undefined}
        tabIndex={learnMoreHref ? -1 : 0}
        disableRipple
        sx={{ padding: '16px', height: '100%' }}>
        <CardContent className={cardContent}>
          <Flex flexDirection='column' justifyContent='flex-start' alignItems='flex-start'>
            <Grid container item direction='column' XSmall={12}>
              <Grid className={header} item container spacing={1} wrap='nowrap'>
                <Grid item className='shrink-0'>
                  <Avatar alt={insightType}>
                    <Icon fontSize='small' />
                  </Avatar>
                </Grid>
                <Grid item className='min-width-0 grow-1'>
                  <Typography variant='h6' color='primary'>
                    {headerText}
                  </Typography>
                </Grid>
              </Grid>
              <Grid item>
                <Typography variant='body1' color='primary'>
                  {descriptionText}
                  {learnMoreHref && (
                    <>
                      {' '}
                      <Link
                        href={learnMoreHref}
                        variant='Inline'
                        underline='always'
                        isExternal={false}>
                        {translateWithNamespace(
                          TranslationNamespace.Controls,
                          'Action.ViewDetails',
                        )}
                      </Link>
                    </>
                  )}
                </Typography>
              </Grid>
            </Grid>
          </Flex>
          <div className={actionContainer}>
            <InsightAction insightType={insightType} actionText={actionText} />
          </div>
        </CardContent>
      </CardActionArea>
    </Card>
  );
};

export default StaticInsightCard;
