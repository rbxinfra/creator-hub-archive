import { useMemo, type FC } from 'react';
import useSessionBrowserFilters from '../hooks/useSessionBrowserFilters';
import { SessionFilterOptionsSchema } from '../types/Filters';
import { getDateRangeBounds } from '../utils/filterUtils';
import ClientSessionBrowserFilterChips from './ClientSessionBrowserFilterChips';
import ClientSessionBrowserFilterDrawer from './ClientSessionBrowserFilterDrawer';
import ClientSessionBrowserTable from './ClientSessionBrowserTable';
import DateRangeControl from './DateRangeControl';

const ClientSessionBrowserPageContent: FC<{ universeId: number }> = ({ universeId }) => {
  const { dateRange, sessionFilters, updateDateRange, updateSessionFilters, isUrlReady } =
    useSessionBrowserFilters();
  const queryOptions = useMemo(() => {
    const bounds = getDateRangeBounds(dateRange);
    const parseResult = SessionFilterOptionsSchema.safeParse({
      ...sessionFilters,
      startTime: bounds?.min,
      endTime: bounds?.max,
    });
    return parseResult.success ? parseResult.data : {};
  }, [dateRange, sessionFilters]);

  if (!isUrlReady) {
    return null;
  }

  return (
    <div className='flex flex-col gap-medium padding-top-small'>
      <div className='flex flex-col gap-medium width-full large:flex-row large:items-end'>
        <DateRangeControl value={dateRange} onChange={updateDateRange} />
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
        dateRange={dateRange}
      />
    </div>
  );
};

export default ClientSessionBrowserPageContent;
