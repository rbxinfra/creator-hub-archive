import type { FunctionComponent } from 'react';
import { Button } from '@rbx/foundation-ui';
import { useTranslation, type Locale } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useLocaleMapGivenCurrentLanguage } from '@modules/localization/localization/hooks/useLocaleMap';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

const TicketTranslationButton: FunctionComponent<{
  locale: Locale;
  sourceLanguageCode?: string;
  hasTranslation: boolean;
  showOriginal: boolean;
  isTranslating: boolean;
  onClick: () => void;
}> = ({ locale, sourceLanguageCode, hasTranslation, showOriginal, isTranslating, onClick }) => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { languagesMap } = useLocaleMapGivenCurrentLanguage(locale);
  const sourceLanguage = sourceLanguageCode ? languagesMap.get(sourceLanguageCode) : undefined;
  let label = tPendingTranslation(
    'View translation',
    'Button under ticket activity that displays translated player messages',
    translationKey('Action.ViewTranslation', TranslationNamespace.PlayerFeedback),
  );
  if (hasTranslation && !showOriginal) {
    label = sourceLanguage
      ? tPendingTranslation(
          'View original ({language})',
          'Restore original ticket messages; language is their localized source language name',
          translationKey('Action.ViewOriginalLanguage', TranslationNamespace.PlayerFeedback),
          { language: sourceLanguage },
        )
      : tPendingTranslation(
          'View original',
          'Restore original ticket messages when their source language is unknown or mixed',
          translationKey('Action.ViewOriginal', TranslationNamespace.PlayerFeedback),
        );
  }

  return (
    <Button
      variant='Utility'
      size='Medium'
      icon='icon-regular-language-characters'
      className='self-start'
      isLoading={isTranslating && !hasTranslation}
      aria-disabled={isTranslating && !hasTranslation}
      aria-busy={isTranslating}
      aria-label={
        isTranslating && !hasTranslation ? translation.translate('Action.Translating') : label
      }
      onClick={isTranslating && !hasTranslation ? undefined : onClick}>
      <span className='padding-right-xsmall'>{label}</span>
    </Button>
  );
};

export default TicketTranslationButton;
