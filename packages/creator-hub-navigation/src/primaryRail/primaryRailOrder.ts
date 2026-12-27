// Order only: authentication, feature visibility, destinations and events live in PrimaryRailContent.
export const CURRENT_PRIMARY_RAIL_ORDER = [
  'Home',
  'Creations',
  'Learn',
  'Store',
  'Forum',
  'Updates',
  'MainDivider',
  'Finances',
  'Analytics',
  'Collaboration',
  'Ads',
  'ToolsDivider',
] as const;

export const REORDERED_PRIMARY_RAIL_ORDER = [
  'Home',
  'Creations',
  'Analytics',
  'Finances',
  'Ads',
  'MainDivider',
  'Learn',
  'Store',
  'Forum',
  'Updates',
  'Collaboration',
  'ToolsDivider',
] as const;
