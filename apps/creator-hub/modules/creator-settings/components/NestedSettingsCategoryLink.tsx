import type { FunctionComponent } from 'react';
import React from 'react';
import NextLink from 'next/link';
import { NavigateNextIcon, Grid, Typography, Divider } from '@rbx/ui';
import useNotificationsSettingsCategoryLinkStyles from '../notifications-settings/home/NotificationsSettingsCategoryLink.styles';

type NestedSettingsCategoryLinkProps = {
  categoryKey: string;
  categoryFriendlyKey: string;
  categoryDescription: string;
  onClick?: () => void;
  href?: string;
  divider: boolean;
};

const NestedSettingsCategoryLink: FunctionComponent<
  React.PropsWithChildren<NestedSettingsCategoryLinkProps>
> = ({ categoryFriendlyKey, categoryKey, onClick, href, divider, categoryDescription }) => {
  const { classes: styles } = useNotificationsSettingsCategoryLinkStyles();
  const category = (
    <Grid
      container
      data-testid={`category-link-${categoryKey}`}
      direction='row'
      key={categoryKey}
      onClick={onClick}
      className={styles.container}>
      <Grid className={styles.leftContent} zeroMinWidth>
        <Typography variant='h4' display='block' noWrap>
          {categoryFriendlyKey}
        </Typography>
        {categoryDescription && (
          <Typography className={styles.subtext} variant='body1' color='secondary' display='block'>
            {categoryDescription}
          </Typography>
        )}
      </Grid>

      {/* TODO: (@asun 06/16/23) https://roblox.atlassian.net/browse/CRF-3285 translate aria-labels} */}
      <Grid className={styles.rightContent}>
        <NavigateNextIcon color='secondary' />
      </Grid>
    </Grid>
  );
  return (
    <>
      {href ? (
        <NextLink href={href} className='no-underline content-default'>
          {category}
        </NextLink>
      ) : (
        category
      )}
      {divider && <Divider />}
    </>
  );
};

export default NestedSettingsCategoryLink;
