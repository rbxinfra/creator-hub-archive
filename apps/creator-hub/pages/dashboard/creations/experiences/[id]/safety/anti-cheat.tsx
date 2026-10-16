import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import { useFlag } from '@rbx/flags';
import { enhancedAntiCheatAccess } from '@generated/flags/antiCheat';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import { PageLoading } from '@modules/miscellaneous/components';
import { PageNotFound } from '@modules/miscellaneous/error';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import AntiCheatPageTitle from '@modules/safety-controls/antiCheat/components/AntiCheatPageTitle';
import AntiCheatV1Page from '@modules/safety-controls/antiCheat/components/AntiCheatV1Page';

// Safety > Anti-cheat, gated by `enhancedAntiCheatAccess`: the V1 trust level breakdown. Creators act
// on trust levels in their own Luau code, so the page saves nothing.
const AntiCheatPage: NextLayoutPage = () => {
  const { gameDetails } = useCurrentGame();
  const universeId = gameDetails?.id;
  const { ready: isAccessFlagReady, value: isAntiCheatEnabled } = useFlag(enhancedAntiCheatAccess, {
    universeId: universeId ?? 0,
  });

  if (!isAccessFlagReady || universeId === undefined) {
    return <PageLoading />;
  }

  if (!isAntiCheatEnabled) {
    return <PageNotFound />;
  }

  return <AntiCheatV1Page universeId={universeId} />;
};

AntiCheatPage.getPageLayout = (page: ReactNode) =>
  getCreationsPageLayout(page, { title: <AntiCheatPageTitle /> });
AntiCheatPage.loggerConfig = { rosId: RosTeams.AntiCheat };

export default AntiCheatPage;
