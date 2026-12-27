import type { FunctionComponent } from 'react';
import React from 'react';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Grid, Typography, CircularProgress } from '@rbx/ui';
import { EmptyGrid } from '@modules/miscellaneous/components';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useOverviewStyles from '../../common/components/Overview.styles';
import useCurrentBadge from '../hooks/useCurrentBadge';
import BadgeOverview from './BadgeOverview';

// TODO(@lguan-cn, 2022-03-24): JIRA-742 Configuring badge logic and component to be deleted after badge migration
const BadgeOverviewContainer: FunctionComponent<React.PropsWithChildren> = () => {
  const { translate } = useTranslation();
  const { badgeDetails, isBadgeRefreshRequired } = useCurrentBadge();
  const {
    classes: { section },
  } = useOverviewStyles();

  return (
    <section className={section}>
      <Grid container justifyContent='space-between' alignItems='center'>
        {badgeDetails === undefined || badgeDetails === null ? (
          <EmptyGrid>
            {badgeDetails === null ? (
              <Typography color='secondary' align='center'>
                {translate('Message.UnableToLoadBadge')}
              </Typography>
            ) : (
              <CircularProgress />
            )}
          </EmptyGrid>
        ) : (
          <BadgeOverview
            badgeDetails={badgeDetails}
            isThumbnailRefreshRequired={isBadgeRefreshRequired}
          />
        )}
      </Grid>
    </section>
  );
};

export default withTranslation(BadgeOverviewContainer, [
  TranslationNamespace.Creations,
  TranslationNamespace.Controls,
  TranslationNamespace.Error,
  TranslationNamespace.ConfigureItem,
]);
