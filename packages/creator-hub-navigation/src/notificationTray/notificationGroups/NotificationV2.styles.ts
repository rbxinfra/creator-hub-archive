import type { CSSProperties } from 'react';
import { makeStyles } from '@rbx/ui';
import { notificationOverflowMenuZIndex } from '../../topNavigation/constants/navigationConstants';
import { m2TrayMobileBreakpoint } from '../NotificationBell.styles';
import { m2TrayDesktopDefaultWidth } from '../NotificationList.styles';

const MAX_LINES = 2;
const TITLE_ONLY_MAX_LINES = 4;
// `text-title-medium`, the title's typography: font-size-350 at line-height 140%
const TITLE_LINE_HEIGHT = 'calc(var(--font-size-350) * 1.4)';
const CONTENT_PADDING_Y = 16;
const CONTENT_PADDING_X = 20;
const OVERFLOW_BTN_SIZE = 20;
const useNotificationStyles = makeStyles()((theme) => ({
  card: {
    borderRadius: 8,
    backgroundColor: 'transparent',
  },

  container: {
    backgroundColor: theme.palette.surface[400],
    padding: '8px 12px 8px 8px',
    flexWrap: 'nowrap',
    gap: 4,
    minHeight: 52,
    alignItems: 'center',
  },

  containerMultiLine: {
    alignItems: 'flex-start',
  },

  readIconContainer: {
    height: '100%',
    display: 'flex',
    justifyContent: 'center',
    flexDirection: 'column',
    alignItems: 'center',
    padding: 5,
  },

  readIcon: {
    borderRadius: '100%',
  },

  notificationText: {
    overflow: 'hidden',
  },

  truncatedText: {
    overflow: 'hidden',
    display: '-webkit-box',
    WebkitLineClamp: MAX_LINES,
    // oxlint-disable-next-line typescript/no-deprecated
    WebkitBoxOrient: 'vertical',
    wordBreak: 'break-word',
  },

  disabledDot: {
    backgroundColor: theme.palette.states.disabled,
  },

  rightSection: {
    gap: 2,
    flexWrap: 'nowrap',
    alignItems: 'center',
  },

  badgeContainer: {
    width: 16,
    height: 16,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },

  timeText: {
    whiteSpace: 'nowrap',
    fontSize: 14,
    lineHeight: 1.4,
  },

  menuButton: {
    padding: 2,
    width: 20,
    height: 20,
    '&:hover': {
      backgroundColor: 'transparent',
    },
  },

  // foundation style notifications
  root: {
    maxWidth: m2TrayDesktopDefaultWidth,
    outlineOffset: -5,
    [theme.breakpoints.down(m2TrayMobileBreakpoint)]: {
      width: '100%',
    },
  },
  contentWrapper: {
    display: 'flex',
    padding: `${CONTENT_PADDING_Y}px ${CONTENT_PADDING_X}px`,
  },
  linkWrapper: {
    maxWidth: 360,
  },
  clickable: {
    cursor: 'pointer',
  },
  content: {
    marginLeft: 12,
    flex: 1,
  },
  title: {
    flex: 1,
    marginTop: 0,
    marginBottom: 2,
  },
  // the title stands in for a missing body, so it gets the body's taller clamp
  titleOnly: {
    WebkitLineClamp: TITLE_ONLY_MAX_LINES,
  },
  // one line tall, so its contents center on the title's first line rather than on a wrapped title
  titleMeta: {
    height: TITLE_LINE_HEIGHT,
  },
  readIndicator: {
    position: 'relative',
    marginRight: 8,
    width: 4,
    marginLeft: 0,
  },
  isOnOverflowingList: {
    // pull back since scrollbar shifts
    marginRight: -11,
  },
  overflowBtn: {
    height: `${OVERFLOW_BTN_SIZE}px !important`,
    width: `${OVERFLOW_BTN_SIZE}px !important`,
    position: 'relative',
  },
  overflowBtnClickable: {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- TODO: 2026/06/17 packages/creator-hub-navigation/src/notificationTray/notificationGroups/NotificationV2.styles.ts
    position: 'absolute !important' as CSSProperties['position'],
    top: `calc(${CONTENT_PADDING_Y}px + (${TITLE_LINE_HEIGHT} - ${OVERFLOW_BTN_SIZE}px) / 2)`,
    right: CONTENT_PADDING_X,
    pointerEvents: 'auto',
    cursor: 'pointer',
    zIndex: 2,
  },
  overflowBtnClickableWrapper: {
    position: 'absolute',
    top: 0,
    right: 0,
  },
  overflowBtnHidden: {
    visibility: 'hidden',
    opacity: 0,
    right: 0,
    transition: 'visibility 0s, opacity 0.3s ease-in-out',
    pointerEvents: 'none',
  },
  overflowMenu: {
    minWidth: 180,
    marginRight: 8,
    marginTop: 40,
    padding: 4,
  },
  overflowMenuPortal: {
    zIndex: `${notificationOverflowMenuZIndex(theme)} !important`,
  },
}));

export default useNotificationStyles;
