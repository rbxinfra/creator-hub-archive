import type { FunctionComponent } from 'react';
import React, { useCallback } from 'react';
import { useRouter } from 'next/router';
import { useTranslation } from '@rbx/intl';
import { useMediaQuery, Grid, Button, Typography } from '@rbx/ui';
import useLocalizationLayoutStyles from '../../common/components/LocalizationLayout.styles';

const LocalizationTitle: FunctionComponent<React.PropsWithChildren> = () => {
  const isCompactView = useMediaQuery((theme) => theme.breakpoints.down('Medium'));
  const {
    classes: { title },
  } = useLocalizationLayoutStyles();
  const { translate } = useTranslation();
  const router = useRouter();

  const handleClickTranslate = useCallback(() => {
    const { id } = router.query;
    void router.push({
      pathname: `${router.pathname}/translation`,
      query: { id },
    });
  }, [router]);

  return (
    <Grid
      className={title}
      container
      direction='row'
      alignItems='center'
      justifyContent='space-between'
      wrap='nowrap'>
      <Grid item>
        <Typography variant={isCompactView ? 'h3' : 'h1'}>
          {translate('Heading.Localization')}
        </Typography>
      </Grid>

      <Grid item>
        <Button
          variant='contained'
          size={isCompactView ? 'small' : 'large'}
          onClick={handleClickTranslate}>
          {translate('Action.ViewTranslations')}
        </Button>
      </Grid>
    </Grid>
  );
};

export default LocalizationTitle;
