import { makeStyles } from '@rbx/ui';

const useItemThumbnailStyles = makeStyles()((theme) => ({
  // Look thumbnails bypass Thumbnail2d, so this container must own the 1:1
  // aspect ratio that Thumbnail2d normally provides via padding-top.
  thumbnailWithBackground: {
    position: 'relative',
    display: 'block',
    width: '100%',
    height: 'auto',
    aspectRatio: '1 / 1',
    overflow: 'hidden',
    backgroundColor: theme.palette.actionV2.secondary.fill,
  },
  thumbnailImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    objectFit: 'contain',
  },
}));

export default useItemThumbnailStyles;
