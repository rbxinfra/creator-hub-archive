import type { FunctionComponent } from 'react';
import React from 'react';
import { useTranslation } from '@rbx/intl';
import type { Thumbnail2dContainerProps } from '@rbx/thumbnails';
import { ReturnPolicy, Thumbnail2d, ThumbnailTypes, UniverseThumbnailSize } from '@rbx/thumbnails';
import {
  Grid,
  IconButton,
  InfoOutlinedIcon,
  Label,
  makeStyles,
  Tooltip,
  Typography,
} from '@rbx/ui';
import useGetGameDetails from '@modules/react-query/games/gameQueries';

type LinkPreviewProps = {
  universeId: number;
};

type LinkPreviewPresenterProps = {
  targetId: number;
  thumbnailType?: ThumbnailTypes;
  thumbnailSize?: Thumbnail2dContainerProps['size'];
  isSquareThumbnail?: boolean;
  name?: string;
  description?: string;
};

const previewContainerHeight = 185;

const useLinkPreviewStyles = makeStyles()((theme) => ({
  container: {
    paddingTop: 16,
  },
  previewContainer: {
    height: previewContainerHeight,
    overflow: 'hidden',
    flexWrap: 'nowrap',
    backgroundColor: theme.palette.components.media.fill,
    ...theme.border.radius.medium,
  },
  imageContainer: {
    flex: '0 0 329px',
  },
  thumbnailContainer: {
    display: 'inline-block',
  },
  textContainer: {
    height: `calc(${previewContainerHeight}px - 16px)`,
    overflow: 'hidden',
    flexWrap: 'nowrap',
    flexDirection: 'column',
    gap: 6,
    padding: 16,
    flex: 1,
  },
  linkPreview: {
    marginBottom: 8,
  },
  linkPreviewLabel: {
    paddingRight: 0,
    paddingLeft: 0,
  },
}));

export const LinkPreviewPresenter: FunctionComponent<LinkPreviewPresenterProps> = ({
  targetId,
  thumbnailType = ThumbnailTypes.universeThumbnail,
  // eslint-disable-next-line no-underscore-dangle -- This is a valid enum
  thumbnailSize = UniverseThumbnailSize._576x324,
  isSquareThumbnail = false,
  description,
  name,
}) => {
  const {
    classes: {
      container,
      previewContainer,
      imageContainer,
      thumbnailContainer,
      textContainer,
      linkPreview,
      linkPreviewLabel,
    },
    cx,
  } = useLinkPreviewStyles();
  const { translate } = useTranslation();

  const thumbnail = (
    <Thumbnail2d
      containerClass={isSquareThumbnail ? 'block' : thumbnailContainer}
      includeBackground={isSquareThumbnail}
      type={thumbnailType}
      targetId={targetId}
      size={thumbnailSize}
      returnPolicy={ReturnPolicy.PlaceHolder}
      alt={name ?? ''}
    />
  );

  return (
    <Grid container direction='column' columnGap={8} className={container}>
      <Grid container item direction='row' rowGap={0} className={linkPreview}>
        <Label
          variant='text'
          labelText={translate('Label.LinkPreview')}
          className={linkPreviewLabel}
        />
        <Tooltip arrow placement='top' title={translate('Label.LinkPreviewTooltip')}>
          <IconButton aria-label='affiliate-preview-info-icon' color='default' size='small'>
            <InfoOutlinedIcon />
          </IconButton>
        </Tooltip>
      </Grid>
      <Grid container className={cx(previewContainer, 'stroke-standard stroke-default')}>
        <Grid className={isSquareThumbnail ? 'height-full aspect-1-1 shrink-0' : imageContainer}>
          {thumbnail}
        </Grid>
        <Grid container className={textContainer}>
          <Typography variant='body2' color='secondary'>
            {process.env.robloxSiteDomain}
          </Typography>
          <Typography variant='subtitle1'>{name}</Typography>
          <Typography variant='body2' color='secondary'>
            {description}
          </Typography>
        </Grid>
      </Grid>
    </Grid>
  );
};

const LinkPreview: FunctionComponent<LinkPreviewProps> = ({ universeId }) => {
  const { data } = useGetGameDetails([universeId]);

  if (!data?.data || data.data.length === 0) {
    return null;
  }

  const [details] = data.data;
  const { description, name } = details;

  return <LinkPreviewPresenter targetId={universeId} description={description} name={name} />;
};

export default LinkPreview;
