import { useEffect, useMemo } from 'react';
import { RAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import type { RAQIV2BreakdownValue } from '@modules/clients/analytics';
import type { AvatarItemRef } from '../context/AvatarItemNamesMapProvider';
import { useAvatarItemNamesMapFromContext } from '../context/AvatarItemNamesMapProvider';
import type { RAQIV2QueryResponses } from './combineRAQIV2QueryResponses';

export const getAvatarItemRefFromBreakdownValues = (
  breakdownValues: RAQIV2BreakdownValue[],
): AvatarItemRef | null => {
  const itemId = breakdownValues.find(
    ({ dimension }) => dimension === RAQIV2Dimension.AvatarItemId,
  );
  const targetType = breakdownValues.find(
    ({ dimension }) => dimension === RAQIV2Dimension.AvatarItemTargetType,
  )?.value;
  if (!itemId?.value || itemId.displayValue || !targetType || !/^\d+$/.test(itemId.value)) {
    return null;
  }
  return { itemId: itemId.value, targetType };
};

export const getAvatarItemBreakdownRefs = (data: RAQIV2QueryResponses | null): AvatarItemRef[] => {
  const refs = new Map<string, AvatarItemRef>();
  data?.response?.values?.forEach((series) => {
    const ref = series.breakdownValue
      ? getAvatarItemRefFromBreakdownValues(series.breakdownValue)
      : null;
    if (ref) {
      refs.set(`${ref.itemId}:${ref.targetType}`, ref);
    }
  });
  return Array.from(refs.values());
};

// Charts only have names for avatar items the page already loaded, so they hand the items in
// their breakdowns to the provider to fetch.
const useLoadAvatarItemNamesForData = (raqiData: RAQIV2QueryResponses | null) => {
  'use memo';

  const { addAvatarItems } = useAvatarItemNamesMapFromContext();
  const avatarItems = useMemo(() => getAvatarItemBreakdownRefs(raqiData), [raqiData]);

  useEffect(() => {
    if (avatarItems.length > 0) {
      addAvatarItems(avatarItems);
    }
  }, [addAvatarItems, avatarItems]);
};

export default useLoadAvatarItemNamesForData;
