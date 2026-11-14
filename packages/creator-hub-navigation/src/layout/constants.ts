import type { TProductKey } from '../types';

export const PRIMARY_RAIL_GRID_AREA = 'rail';
export const HEADER_GRID_AREA = 'header';
export const CONTENT_GRID_AREA = 'content';

export const MAX_CONTENT_WIDTH = 1920;
/** Only mark content whose header is capped to the same width, or the tray opens away from the bell. */
export const MAIN_CONTENT_ELEMENT_ID = 'creator-hub-main-content';
/**
 * Matches the Studio Start Page sidebar.
 * StartPage PageMenu is MENU_CONTENT_WIDTH (200) plus padding-medium (12) on each side.
 */
export const PRIMARY_RAIL_WIDTH = 224;
export const PRIMARY_RAIL_COLLAPSE_WIDTH = 72;
/** Horizontal inset for primary + secondary rail content (matches Figma). */
export const RAIL_HORIZONTAL_PADDING = 16;
/** 1px divider between L1/L2 (and All Tools side edges). */
export const RAIL_DIVIDER_WIDTH = 1;
export const PRIMARY_RAIL_DRAWER_Z_INDEX = 100;
// NOTE (@mbae, 2026-02-09): foundation-web-portal-zindex uses 1050 zIndex, which conflicts if we don't set this directly on the primaryRail
export const PRIMARY_RAIL_Z_INDEX = 1049;
export const COMPACT_TRANSITION_DURATION = 225;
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
