import { useMemo, type FC } from 'react';
import useSessionBrowserFilters from '../hooks/useSessionBrowserFilters';
import { SessionFilterOptionsSchema } from '../types/Filters';
import { getDateRangeBounds } from '../utils/filterUtils';
import ClientSessionBrowserExitReasonFilter from './ClientSessionBrowserExitReasonFilter';
import ClientSessionBrowserFilterChips from './ClientSessionBrowserFilterChips';
import ClientSessionBrowserFilterDrawer from './ClientSessionBrowserFilterDrawer';
import ClientSessionBrowserTable from './ClientSessionBrowserTable';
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
  const queryOptions = useMemo(() => {
    const bounds = getDateRangeBounds(dateRange);
    return SessionFilterOptionsSchema.parse({
      ...sessionFilters,
      startTime: bounds?.min,
      endTime: bounds?.max,
    });
  }, [dateRange, sessionFilters]);

  // Not ready until the router has read the URL and any filters the creator left the browser on
  // have been restored into it. Rendering earlier would query the default filters, then query again
  // once the real ones arrived.
  if (!isUrlReady) {
    return null;
  }

  return (
    <div className='flex flex-col gap-medium padding-top-small'>
      <div className='flex flex-col gap-medium width-full large:flex-row large:items-end'>
        <SessionBrowserTimeRangeControl value={dateRange} onChange={updateDateRange} />
        <ClientSessionBrowserExitReasonFilter
          filters={sessionFilters}
          onChange={updateSessionFilters}
        />
        <ClientSessionBrowserFilterDrawer
          filters={sessionFilters}
          universeId={universeId}
          onApply={updateSessionFilters}
        />
      </div>
      <ClientSessionBrowserFilterChips
        universeId={universeId}
        filters={sessionFilters}
        onChange={updateSessionFilters}
      />
      <ClientSessionBrowserTable
        universeId={universeId}
        queryOptions={queryOptions}
        initialPage={returnPage}
        onPageChange={recordPage}
        initialSort={returnSort}
        onSortChange={recordSort}
      />
    </div>
  );
};

export default ClientSessionBrowserPageContent;
