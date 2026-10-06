import type { FunctionComponent } from 'react';
import React from 'react';
import { withTranslation, useTranslation } from '@rbx/intl';
import { CardActionArea, cardActionAreaClasses, makeStyles, Typography } from '@rbx/ui';
import { useConversionTracker } from '@modules/miscellaneous/hooks';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { TNextStepsTopic } from '../../constants/nextStepsConstants';
import { NextStepsTileSize } from '../../constants/tileConstants';
import { EHomepageSection } from '../../utils/eventUtils';
import Card from '../common/Card';
import CardContent from '../common/CardContent';

const useStyles = makeStyles()((theme) => ({
  card: {
    width: NextStepsTileSize.small.width,
    minHeight: NextStepsTileSize.small.height,
  },
  tile: {
    // Paint the hover fill on the Card, which also owns the outline, so both respond to the same
    // hover. The action area's own highlight starts inside the 1px border and misses it.
    '&:hover, &:focus-within': {
      backgroundColor: theme.palette.states.hover,
    },
  },
  content: {
    padding: 24,
  },
  cardActionArea: {
    height: '100%',
    [`& .${cardActionAreaClasses.focusHighlight}`]: {
      backgroundColor: 'transparent',
      opacity: 0,
    },
  },
  icon: {
    fontSize: 24,
    marginBottom: 12,
  },
  header: {
    display: 'block',
    lineClamp: 2,
    WebkitLineClamp: 2,
    maxHeight: 47,
    marginBottom: 6,
    overflow: 'hidden',
    // oxlint-disable-next-line typescript/no-deprecated -- Required for multi-line truncation.
    boxOrient: 'vertical',
    // oxlint-disable-next-line typescript/no-deprecated -- Required for multi-line truncation.
    WebkitBoxOrient: 'vertical',
    '@supports (display: -webkit-box)': {
      display: '-webkit-box',
    },
  },
  description: {
    display: 'block',
    lineClamp: 2,
    WebkitLineClamp: 2,
    maxHeight: 38,
    overflow: 'hidden',
    // oxlint-disable-next-line typescript/no-deprecated -- Required for multi-line truncation.
    boxOrient: 'vertical',
    '-webkit-box-orient': 'vertical',
    '@supports (display: -webkit-box)': {
      display: '-webkit-box',
    },
  },
}));

type TNextStepsTileProps = { data: TNextStepsTopic };
export const NextStepsTile: FunctionComponent<React.PropsWithChildren<TNextStepsTileProps>> = ({
  data: { id, title, description, url, IconComponent, openInNewTab },
}) => {
  const { translate } = useTranslation();
  const { ref: tileRef, onConvert } = useConversionTracker<HTMLDivElement>('homeNextStepTile', {
    additionalParams: {
      page: 'homepage',
      section: EHomepageSection.ExploreCreatorHub,
      id,
    },
  });

  const {
    classes: { card, tile, content, icon, header, description: descriptionText, cardActionArea },
    cx,
  } = useStyles();

  return (
    <Card classes={{ root: cx(card, tile) }} ref={tileRef} variant='outlined'>
      <CardActionArea
        onClick={() => {
          onConvert('clickTile');
        }}
        classes={{ root: cx(card, cardActionArea) }}
        disableRipple
        href={url}
        target={openInNewTab ? '_blank' : '_self'}
        rel='noreferrer noopener'>
        <CardContent classes={{ root: content }}>
          <IconComponent classes={{ root: icon }} />

          <Typography classes={{ root: header }} variant='h6'>
            {translate(title)}
          </Typography>

          <Typography classes={{ root: descriptionText }} variant='body2' color='secondary'>
            {translate(description)}
          </Typography>
        </CardContent>
      </CardActionArea>
    </Card>
  );
};

export default withTranslation(NextStepsTile, [TranslationNamespace.Home]);
