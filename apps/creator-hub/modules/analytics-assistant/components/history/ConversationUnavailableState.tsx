import type { FC } from 'react';
import NextLink from 'next/link';
import { useRouter } from 'next/router';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import AnalyticsQueryParams from '@modules/charts-generic/enums/AnalyticsQueryParams';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

const ConversationUnavailableState: FC = () => {
  const router = useRouter();
  const { translate } = useTranslationWrapper(useTranslation());
  const query = { ...router.query };
  delete query[AnalyticsQueryParams.ConversationId];
  const message = translate(
    translationKey(
      'Message.AIChat.ConversationUnavailable',
      TranslationNamespace.AnalyticsAssistant,
    ),
  );
  const newChatLabel = translate(
    translationKey('Action.AIChat.NewConversation', TranslationNamespace.AnalyticsAssistant),
  );
  return (
    <div className='flex flex-col items-center gap-medium padding-large'>
      <p role='alert' className='margin-none text-body-medium'>
        {message}
      </p>
      <NextLink
        href={{ pathname: router.pathname, query }}
        className='text-label-medium content-link'>
        {newChatLabel}
      </NextLink>
    </div>
  );
};

export default withTranslation(ConversationUnavailableState, [
  TranslationNamespace.AnalyticsAssistant,
]);
