import type { NextLayoutPage } from 'next';
import Authenticated from '@modules/authentication/Authenticated';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import ChatPageContent from '@modules/preset-chat/components/ChatPageContent';

const Chat: NextLayoutPage = () => {
  return (
    <Authenticated>
      <ChatPageContent />
    </Authenticated>
  );
};

Chat.getPageLayout = getCreationsPageLayout;
Chat.loggerConfig = { rosId: RosTeams.PublicCommunication };

export default Chat;
