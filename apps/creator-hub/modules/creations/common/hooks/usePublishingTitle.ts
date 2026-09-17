import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

const usePublishingTitle = (): string => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  return tPendingTranslation(
    'Publishing',
    'Title for the experience publishing page and its navigation item',
    translationKey('Heading.Publishing', TranslationNamespace.Publishing),
  );
};

export default usePublishingTitle;
