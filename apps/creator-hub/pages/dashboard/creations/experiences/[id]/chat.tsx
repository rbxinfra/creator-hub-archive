import type { NextLayoutPage } from 'next';
import Authenticated from '@modules/authentication/Authenticated';
import ChatPageContent from '@modules/chat/components/ChatPageContent';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';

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
