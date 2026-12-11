import { useMemo, type FC } from 'react';
import { useFlag } from '@rbx/flags';
import { isObservabilityDataCapturesEnabled } from '@generated/flags/creatorAnalytics';
import useSessionBrowserFilters from '../hooks/useSessionBrowserFilters';
import { SessionFilterOptionsSchema } from '../types/Filters';
import { getDateRangeBounds } from '../utils/filterUtils';
import ClientSessionBrowserExitReasonFilter from './ClientSessionBrowserExitReasonFilter';
import ClientSessionBrowserFilterChips from './ClientSessionBrowserFilterChips';
import ClientSessionBrowserFilterDrawer from './ClientSessionBrowserFilterDrawer';
import ClientSessionBrowserTable from './ClientSessionBrowserTable';
import ObservabilityInsightMockCard from './ObservabilityInsightMockCard';
import SessionBrowserTimeRangeControl from './SessionBrowserTimeRangeControl';

const ClientSessionBrowserPageContent: FC<{ universeId: number }> = ({ universeId }) => {
  const {
    dateRange,
    sessionFilters,
    updateDateRange,
    updateSessionFilters,
    isUrlReady,
    returnPage,
    returnSort,
    recordPage,
    recordSort,
  } = useSessionBrowserFilters(universeId);
  const { ready: isDataCapturesFlagReady, value: isDataCapturesEnabled } = useFlag(
    isObservabilityDataCapturesEnabled,
    { universeId },
  );
  const isDataAvailabilityEnabled = isDataCapturesFlagReady && isDataCapturesEnabled;
  const queryOptions = useMemo(() => {
    const bounds = getDateRangeBounds(dateRange);
    // A URL can carry capture filters the creator has no control for; they would hide sessions
    // without any chip or field explaining why.
    const {
      hasMicroProfiler: _hasMicroProfiler,
      hasSceneAnalysis: _hasSceneAnalysis,
      ...otherFilters
    } = sessionFilters;
    return SessionFilterOptionsSchema.parse({
      ...(isDataAvailabilityEnabled ? sessionFilters : otherFilters),
      startTime: bounds?.min,
      endTime: bounds?.max,
    });
  }, [dateRange, isDataAvailabilityEnabled, sessionFilters]);

  // Not ready until the router has read the URL, saved filters are restored, and the capture flag
  // has resolved. Rendering earlier would query once without those filters and again with them, and
  // the table would keep the columns from the first result.
  if (!isUrlReady || !isDataCapturesFlagReady) {
    return null;
  }

  return (
    <div className='flex flex-col gap-medium padding-top-small'>
      <ObservabilityInsightMockCard universeId={universeId} placement='sessionList' />
      <ObservabilityInsightMockCard universeId={universeId} placement='default' />
      <div className='flex flex-col gap-medium width-full large:flex-row large:items-end'>
        <SessionBrowserTimeRangeControl value={dateRange} onChange={updateDateRange} />
        <ClientSessionBrowserExitReasonFilter
          filters={sessionFilters}
          onChange={updateSessionFilters}
        />
        <ClientSessionBrowserFilterDrawer
          filters={sessionFilters}
          universeId={universeId}
          isDataAvailabilityEnabled={isDataAvailabilityEnabled}
          onApply={updateSessionFilters}
        />
      </div>
      <ClientSessionBrowserFilterChips
        universeId={universeId}
        filters={sessionFilters}
        isDataAvailabilityEnabled={isDataAvailabilityEnabled}
        onChange={updateSessionFilters}
      />
      <ClientSessionBrowserTable
        key={String(isDataAvailabilityEnabled)}
        universeId={universeId}
        queryOptions={queryOptions}
        isDataAvailabilityEnabled={isDataAvailabilityEnabled}
        initialPage={returnPage}
        onPageChange={recordPage}
        initialSort={returnSort}
        onSortChange={recordSort}
      />
    </div>
  );
};

export default ClientSessionBrowserPageContent;
