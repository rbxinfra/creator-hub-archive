import { useCallback, useEffect, useState } from 'react';
import { RAQIV2Dimension, RAQIV2Universe } from '@rbx/creator-analytics/configured';
import type { RAQIV2BreakdownValue } from '@modules/clients/analytics';
import type { RAQIV2TableRowID } from '../adapters/genericRAQIV2TableAdapter';
import type { RowDataResponse } from '../components/RAQIV2/table/GenericDataTable';
import { useUniverseNameMapFromContext } from '../context/UniverseNameMapProvider';

const getUniverseIdFromBreakdownValue = (breakdownValue: RAQIV2BreakdownValue): number | null => {
  const { dimension, value } = breakdownValue;
  if (dimension === RAQIV2Dimension.Universe && value !== RAQIV2Universe.Website) {
    const id = Number(value);
    if (id > 0) {
      return id;
    }
  }
  return null;
};

export const useLoadUniverseIds = () => {
  'use memo';

  const { addUniverseIds } = useUniverseNameMapFromContext();
  const [universeIds, setUniverseIds] = useState<number[]>([]);

  const getNewUniverseIdsFromBreakdownValues = useCallback(
    (values?: Array<RowDataResponse<RAQIV2BreakdownValue[], RAQIV2TableRowID>> | null) => {
      if (!values) {
        return;
      }
      const ids: number[] = [];
      values.forEach(({ rowData }) => {
        rowData.forEach((breakdownValue) => {
          const id = getUniverseIdFromBreakdownValue(breakdownValue);
          if (id) {
            ids.push(id);
          }
        });
      });
      const newUniverseIds = ids.filter((id) => !universeIds.includes(id));
      if (newUniverseIds.length > 0) {
        setUniverseIds((prev) => [...prev, ...newUniverseIds]);
      }
    },
    [setUniverseIds, universeIds],
  );

  useEffect(() => {
    if (universeIds.length > 0) {
      addUniverseIds(universeIds);
    }
  }, [addUniverseIds, universeIds]);

  return getNewUniverseIdsFromBreakdownValues;
};
