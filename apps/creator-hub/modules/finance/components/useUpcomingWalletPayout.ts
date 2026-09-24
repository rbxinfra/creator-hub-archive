import { useMemo } from 'react';
import { useRouter } from 'next/router';
import { useFlag } from '@rbx/flags';
import { creatorWalletsOverviewPreview } from '@generated/flags/creatorBusiness';
import maturedOverviewData from '../mockData/maturedOverviewData';
import type {
  UpcomingWalletPayoutMock,
  UpcomingWalletPayoutStatus,
} from '../types/maturedOverview';

const PAYOUT_STATUSES: readonly UpcomingWalletPayoutStatus[] = ['active', 'paused', 'none'];

const isPayoutStatus = (value: unknown): value is UpcomingWalletPayoutStatus =>
  typeof value === 'string' && (PAYOUT_STATUSES as readonly string[]).includes(value);

/**
 * Upcoming payout card state for the matured overview.
 * In review mode, `?payout=active|paused|none` overrides the mock default.
 * `none` is the Figma "no Robux earnings" empty card, not a hidden card.
 */
export const useUpcomingWalletPayout = (): UpcomingWalletPayoutMock => {
  const router = useRouter();
  const { ready, value: isPreviewEnabled } = useFlag(creatorWalletsOverviewPreview);
  const mock = maturedOverviewData.upcomingPayout;
  const queryStatus = router.query.payout;
  return useMemo(
    () => ({
      ...mock,
      status: ready && isPreviewEnabled && isPayoutStatus(queryStatus) ? queryStatus : mock.status,
    }),
    [isPreviewEnabled, mock, queryStatus, ready],
  );
};
