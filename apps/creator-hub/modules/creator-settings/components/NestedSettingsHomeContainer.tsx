import type { FunctionComponent } from 'react';
import React from 'react';
import { useTranslation } from '@rbx/intl';
import { CircularProgress, Grid, Typography } from '@rbx/ui';
import { EmptyGrid } from '@modules/miscellaneous/components';
import NestedSettingsCategoryLink from './NestedSettingsCategoryLink';
import useNestedSettingsHomeContainerStyles from './NestedSettingsHomeContainer.styles';

export type NestedSettingsItem = {
  key: string;
  // Titles and descriptions are already translated by the caller.
  title: string;
  content: string;
};

type NestedSettingsHomeContainerProps = {
  description: string;
  directory: string;
  items: NestedSettingsItem[];
};

const NestedSettingsHomeContainer: FunctionComponent<
  React.PropsWithChildren<NestedSettingsHomeContainerProps>
> = ({ description, directory, items }) => {
  const { ready: translateReady } = useTranslation();
  const { classes: styles } = useNestedSettingsHomeContainerStyles();

  if (!translateReady) {
    return (
      <EmptyGrid>
        <CircularProgress />
      </EmptyGrid>
    );
  }

  const settingsTable = items.map((category, index: number) => {
    return (
      <NestedSettingsCategoryLink
        key={category.key}
        categoryKey={category.key || ''}
        categoryFriendlyKey={category.title}
        categoryDescription={category.content}
        href={`/settings/${directory}/${category.key}`}
        divider={index !== Object.keys(items).length - 1}
      />
    );
  });

  return (
    <Grid className={styles.grid} container direction='column'>
      <Grid className={styles.titleRowGap} item container direction='column'>
        <Grid item>
          <Typography variant='body1'>{description}</Typography>
        </Grid>
      </Grid>
      <Grid container direction='column'>
        {settingsTable}
      </Grid>
    </Grid>
  );
};

export default NestedSettingsHomeContainer;
