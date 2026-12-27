import { makeStyles } from '@rbx/ui';
import {
  COMPACT_TRANSITION_EASING,
  COMPACT_TRANSITION_TIME,
  LABEL_HIDE_TRANSITION,
  LABEL_SHOW_TRANSITION,
  PRIMARY_RAIL_COLLAPSE_WIDTH,
  PRIMARY_RAIL_WIDTH,
} from '../../layout/constants';

const LABEL_MAX_WIDTH = 200;
const ROW_SIZE = 'var(--size-1000)';
const BOTTOM_PADDING = 'var(--padding-small)';
const ITEM_GAP = 'var(--gap-xsmall)';
const EXPANDED_PADDING = 'var(--padding-medium)';
const COLLAPSED_PADDING = 'var(--padding-large)';
const ICON_INSET = 'var(--size-250)';
const EXPANDED_ICON_INSET = 'var(--size-350)';
const LABEL_INSET = 'var(--size-450)';
const CAPTION_ROW_GAP = 'var(--gap-small)';
// Foundation's collapsed caption box. Centering it in the 72px rail leaves 8px on each side.
const CAPTION_BOX_WIDTH = 'var(--size-1400)';
const CAPTION_TOP = `calc(${ICON_INSET} + var(--icon-size-medium) + var(--size-100))`;
const CAPTION_BOX_HEIGHT = `calc(${CAPTION_TOP} + var(--size-350) + var(--padding-small))`;
const CAPTION_ICON_INSET = `calc((${CAPTION_BOX_WIDTH} - var(--icon-size-medium)) / 2)`;
const LABELED_COLLAPSE_ICON_INSET = `calc((${PRIMARY_RAIL_COLLAPSE_WIDTH} - var(--icon-size-medium)) / 2)`;

const motion = (...properties: string[]) =>
  properties
    .map((property) => `${property} ${COMPACT_TRANSITION_TIME} ${COMPACT_TRANSITION_EASING}`)
    .join(', ');

const useRailStyles = makeStyles()((theme) => ({
  railContainer: {
    display: 'flex',
    position: 'relative',
    zIndex: 200,
    height: '100%',
    flexDirection: 'column',
    flexWrap: 'nowrap',
    padding: `0 ${EXPANDED_PADDING} ${BOTTOM_PADDING}`,
    gap: ITEM_GAP,
    backgroundColor: theme.palette.navigation.default,
    width: PRIMARY_RAIL_WIDTH,
    scrollbarWidth: 'none',
    overscrollBehavior: 'none',
  },

  railContainerTransition: {
    transition: motion('width', 'padding', 'gap'),
  },

  railContainerIconOnly: {
    width: PRIMARY_RAIL_COLLAPSE_WIDTH,
    padding: `0 ${COLLAPSED_PADDING} ${BOTTOM_PADDING}`,
    gap: ITEM_GAP,
  },

  railContainerLabeledCollapse: {
    width: PRIMARY_RAIL_COLLAPSE_WIDTH,
    // No side padding. The caption box is narrower than the rail and centered in it.
    paddingLeft: 0,
    paddingRight: 0,
  },

  railContainerLabels: {
    gap: CAPTION_ROW_GAP,
  },

  railContainerSticky: {
    minHeight: 0,
    overflowX: 'hidden',
    overflowY: 'auto',
  },

  railBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: ITEM_GAP,
    flex: '1 1 auto',
    minHeight: ROW_SIZE,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'none',
    scrollbarWidth: 'none',
    '&::-webkit-scrollbar': {
      display: 'none',
    },
  },

  railHeader: {
    display: 'flex',
    flexDirection: 'column',
    flexShrink: 0,
    gap: CAPTION_ROW_GAP,
  },

  railFooter: {
    display: 'flex',
    flexDirection: 'column',
    flexShrink: 0,
    gap: ITEM_GAP,
  },

  headerContainer: {
    width: '100%',
    minHeight: '64px',
    paddingTop: '12px',
    display: 'flex',
    alignSelf: 'flex-start',
    alignItems: 'center',
  },

  header: {
    justifyContent: 'flex-start',
    paddingLeft: EXPANDED_ICON_INSET,
    textWrap: 'nowrap',
    transition: motion('opacity', 'padding-left'),
    '&:hover': {
      backgroundColor: 'unset',
    },
  },

  headerCompact: {
    paddingLeft: ICON_INSET,
  },

  headerLabeledCollapse: {
    paddingLeft: LABELED_COLLAPSE_ICON_INSET,
  },

  headerCollapseIcon: {
    height: 'fit-content',
  },

  railItemWrapper: {
    display: 'flex',
    width: '100%',
    minHeight: ROW_SIZE,
    margin: 0,
    padding: 0,
    alignItems: 'center',
    ...theme.border.radius.medium,
  },

  railItemWrapperLabels: {
    flexShrink: 0,
    height: ROW_SIZE,
    minHeight: 'unset',
  },

  railItemWrapperCaption: {
    alignSelf: 'center',
    width: CAPTION_BOX_WIDTH,
    height: CAPTION_BOX_HEIGHT,
  },

  railItemWrapperTransition: {
    transition: motion('width', 'height'),
  },

  railItemNoHover: {
    '&:hover': {
      backgroundColor: 'transparent',
    },
  },

  railItem: {
    width: '100%',
    minWidth: 'unset',
    minHeight: ROW_SIZE,
    paddingLeft: EXPANDED_ICON_INSET,
    justifyContent: 'flex-start',
    alignItems: 'center',
    textWrap: 'nowrap',
    wordBreak: 'break-all',
  },

  railItemLabels: {
    height: '100%',
    minHeight: 'unset',
    paddingTop: ICON_INSET,
    paddingBottom: 0,
    alignItems: 'flex-start',
  },

  railItemCaption: {
    paddingLeft: CAPTION_ICON_INSET,
  },

  railItemTransition: {
    transition: motion('padding-left'),
  },

  railItemBottom: {
    marginTop: 'auto',
  },

  startIcon: {
    marginLeft: 0,
    marginRight: 0,
  },

  railItemIconOnly: {
    width: ROW_SIZE,
    height: ROW_SIZE,
    minWidth: ROW_SIZE,
    minHeight: ROW_SIZE,
    padding: 0,
    paddingLeft: ICON_INSET,
    justifyContent: 'flex-start',
    alignItems: 'center',
    ...theme.border.radius.medium,
    '&:hover': {
      backgroundColor: 'transparent',
    },
  },

  caption: {
    position: 'absolute',
    top: CAPTION_TOP,
    left: 0,
    width: CAPTION_BOX_WIDTH,
    boxSizing: 'border-box',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    textAlign: 'center',
    opacity: 1,
    pointerEvents: 'none',
  },

  captionTransition: {
    transition: LABEL_SHOW_TRANSITION,
  },

  captionHidden: {
    opacity: 0,
    transition: LABEL_HIDE_TRANSITION,
  },

  label: {
    opacity: 1,
    paddingLeft: LABEL_INSET,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    maxWidth: LABEL_MAX_WIDTH,
    [theme.breakpoints.up('Large')]: {
      fontSize: 14,
    },
  },

  labelInIconRow: {
    lineHeight: 'var(--icon-size-medium)',
  },

  labelResizing: {
    textOverflow: 'clip',
  },

  labelTransition: {
    transition: LABEL_SHOW_TRANSITION,
  },

  labelHidden: {
    opacity: 0,
    maxWidth: 0,
    paddingLeft: 0,
    transition: `${LABEL_HIDE_TRANSITION}, max-width 0ms ${COMPACT_TRANSITION_TIME}, padding-left 0ms ${COMPACT_TRANSITION_TIME}`,
  },

  headerLabel: {
    fontSize: 22,
    textTransform: 'uppercase',
  },
}));

export default useRailStyles;
