import type { FunctionComponent } from 'react';
import { Badge } from '@rbx/foundation-ui';
import { Grid, Typography, useMediaQuery } from '@rbx/ui';
import type { FormattedText } from '@modules/analytics-translations/types';

export type AnalyticsPageTitleProps = {
  text: FormattedText;
  chipLabel?: FormattedText;
};

export const AnalyticsPageTitle: FunctionComponent<AnalyticsPageTitleProps> = ({
  text,
  chipLabel,
}) => {
  const isCompactView = useMediaQuery((theme) => theme.breakpoints.down('Medium'));

  return (
    <Grid item className='flex items-center gap-small'>
      <Typography variant={isCompactView ? 'h3' : 'h1'}>{text}</Typography>
      {chipLabel && <Badge label={chipLabel} variant='Emphasis' size='Small' />}
    </Grid>
  );
};
