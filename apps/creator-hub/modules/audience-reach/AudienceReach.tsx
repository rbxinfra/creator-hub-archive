import type { FC } from 'react';
import { useFlag } from '@rbx/flags';
import { enableAudienceReachV2 } from '@generated/flags/creatorGameops';
import { PageLoading } from '@modules/miscellaneous/components';
import AudienceReachPage from './v1/components/AudienceReachPage';
import AudienceReachV2 from './v2/components/AudienceReachV2';

const AudienceReach: FC = () => {
  const { ready, value: isAudienceReachV2Enabled } = useFlag(enableAudienceReachV2);

  if (!ready) {
    return <PageLoading />;
  }

  if (isAudienceReachV2Enabled) {
    return <AudienceReachV2 />;
  }

  return <AudienceReachPage />;
};

export default AudienceReach;
