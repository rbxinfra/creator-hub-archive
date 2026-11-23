import type { TProductKey } from '../types';

export const PRIMARY_RAIL_GRID_AREA = 'rail';
export const HEADER_GRID_AREA = 'header';
export const CONTENT_GRID_AREA = 'content';

export const MAX_CONTENT_WIDTH = 1920;
/** Only mark content whose header is capped to the same width, or the tray opens away from the bell. */
export const MAIN_CONTENT_ELEMENT_ID = 'creator-hub-main-content';
/** Active deviation: Foundation NavigationRail is 256px. */
export const PRIMARY_RAIL_WIDTH = 224;
export const PRIMARY_RAIL_COLLAPSE_WIDTH = 'var(--size-1800)';
/** Horizontal inset for primary + secondary rail content (matches Figma). */
export const RAIL_HORIZONTAL_PADDING = 16;
export const PRIMARY_RAIL_EXPANDED_PADDING = 'var(--padding-medium)';
/** 1px divider between L1/L2 (and All Tools side edges). */
export const RAIL_DIVIDER_WIDTH = 1;
export const PRIMARY_RAIL_DRAWER_Z_INDEX = 100;
// NOTE (@mbae, 2026-02-09): foundation-web-portal-zindex uses 1050 zIndex, which conflicts if we don't set this directly on the primaryRail
export const PRIMARY_RAIL_Z_INDEX = 1049;
export const COMPACT_TRANSITION_DURATION = 200;
export const COMPACT_TRANSITION_TIME = 'var(--time-200)';
export const COMPACT_TRANSITION_EASING = 'var(--ease-standard-out)';
// Foundation fades a label within a quarter of the eased width change: ~12% of the time out, ~35% in.
const LABEL_FADE_OUT_FRACTION = 0.12;
const LABEL_FADE_IN_DELAY_FRACTION = 0.35;
const LABEL_FADE_OUT = `calc(${COMPACT_TRANSITION_TIME} * ${LABEL_FADE_OUT_FRACTION})`;
const LABEL_FADE_IN_DELAY = `calc(${COMPACT_TRANSITION_TIME} * ${LABEL_FADE_IN_DELAY_FRACTION})`;
/** Midpoint of the gap where every label is fully faded out, so a text swap is never visible. */
export const LABEL_SWAP_DELAY =
  (COMPACT_TRANSITION_DURATION * (LABEL_FADE_OUT_FRACTION + LABEL_FADE_IN_DELAY_FRACTION)) / 2;
export const LABEL_SHOW_TRANSITION = `opacity calc(${COMPACT_TRANSITION_TIME} * 0.65) ${COMPACT_TRANSITION_EASING} ${LABEL_FADE_IN_DELAY}`;
export const LABEL_HIDE_TRANSITION = `opacity ${LABEL_FADE_OUT} linear`;
export const COLUMN_WIDTH = 190;

export const ASSISTANT_PRODUCTS: TProductKey[] = ['Documentation', 'Assistant'] as const;

export const RAIL_ICON_ONLY_STORAGE_KEY = 'creator-hub-rail-icon-only';

export const REQUIRED_TRANSLATION_NAMESPACES = [
  'CreatorDashboard.Navigation',
  'CreatorDocumentation.Navigation',
  'CreatorDashboard.Controls',
  'CreatorDashboard.AssetTypes',
  'CreatorDocumentation.Search',
];
