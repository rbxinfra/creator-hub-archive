export const DataCaptureHomeTabs = {
  Requests: 'requests',
  Collected: 'collected',
} as const;

type DataCaptureHomeTab = (typeof DataCaptureHomeTabs)[keyof typeof DataCaptureHomeTabs];

const isDataCaptureHomeTab = (value: string): value is DataCaptureHomeTab =>
  value === DataCaptureHomeTabs.Requests || value === DataCaptureHomeTabs.Collected;

export const resolveDataCaptureHomeTab = (
  value: string | string[] | undefined,
): DataCaptureHomeTab => {
  const tab = Array.isArray(value) ? value[0] : value;
  return tab !== undefined && isDataCaptureHomeTab(tab) ? tab : DataCaptureHomeTabs.Requests;
};
