import { useEffect } from 'react';
import type { NextLayoutPage } from 'next';
import { useRouter } from 'next/router';
import { useFlag } from '@rbx/flags';
import { presetChatEnabled } from '@generated/flags/presetChat';
import Authenticated from '@modules/authentication/Authenticated';
import CommunicationSettingsContainer from '@modules/chat/communication-settings/CommunicationSettingsContainer';
import ChatTabOptions from '@modules/chat/enums/ChatTabOptions';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import { PageLoading } from '@modules/miscellaneous/components';

/**
 * When preset chat is enabled, communication settings live under the Chat page's Settings
 * tab, so this route redirects there. Otherwise it renders the standalone page.
 */
const CommunicationSettingsRedirect = () => {
  const router = useRouter();
  const universeId = typeof router.query.id === 'string' ? router.query.id : '';
  const { ready, value: isPresetChatEnabled } = useFlag(presetChatEnabled);
  // The Chat page's Settings tab is hidden on luobu, so keep the standalone page there.
  const shouldRedirect =
    process.env.buildTarget !== 'luobu' && ready && isPresetChatEnabled && universeId !== '';

  useEffect(() => {
    if (shouldRedirect) {
      void router.replace({
        pathname: `/dashboard/creations/experiences/${universeId}/chat`,
        query: { activeTab: ChatTabOptions.CommunicationSettings },
      });
    }
  }, [router, shouldRedirect, universeId]);

  if (!ready || shouldRedirect) {
    return <PageLoading />;
  }

  return <CommunicationSettingsContainer />;
};

const CommunicationSettings: NextLayoutPage = () => {
  return (
    <Authenticated>
      <CommunicationSettingsRedirect />
    </Authenticated>
  );
};

CommunicationSettings.getPageLayout = getCreationsPageLayout;
CommunicationSettings.loggerConfig = { rosId: RosTeams.CommunicationCreatorServices };

export default CommunicationSettings;
