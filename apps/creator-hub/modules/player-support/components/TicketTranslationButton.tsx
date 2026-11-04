import { useCallback, useState, type FunctionComponent } from 'react';
import { Button, Snackbar } from '@rbx/foundation-ui';
import { useTranslation, type Locale } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useLocaleMapGivenCurrentLanguage } from '@modules/localization/localization/hooks/useLocaleMap';
import { toastDurationTime } from '@modules/miscellaneous/common';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

const TicketTranslationButton: FunctionComponent<{
  locale: Locale;
  sourceLanguageCode?: string;
  hasTranslation: boolean;
  showOriginal: boolean;
  isTranslating: boolean;
  hasUnavailableTranslation?: boolean;
  isTranslationUnavailable?: boolean;
  onClick: () => void;
}> = ({
  locale,
  sourceLanguageCode,
  hasTranslation,
  showOriginal,
  isTranslating,
  hasUnavailableTranslation = false,
  isTranslationUnavailable = false,
  onClick,
}) => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { languagesMap } = useLocaleMapGivenCurrentLanguage(locale);
  const [unavailableSnackbarId, setUnavailableSnackbarId] = useState(0);
  const unavailableMessage = tPendingTranslation(
    "Translation isn't available for this language",
    'Info snackbar shown when translation is unavailable',
    translationKey('Description.TranslationUnavailable', TranslationNamespace.PlayerFeedback),
  );
  if (unavailableSnackbarId > 0 && !isTranslating && !hasUnavailableTranslation) {
    setUnavailableSnackbarId(0);
  }
  const handleSnackbarClose = useCallback(() => setUnavailableSnackbarId(0), []);
  const handleClick = useCallback(() => {
    if (!hasTranslation) {
      setUnavailableSnackbarId((previous) => previous + 1);
    }
    if (isTranslationUnavailable) {
      return;
    }
    onClick();
  }, [hasTranslation, isTranslationUnavailable, onClick]);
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
    <>
      <Button
        variant='Utility'
        size='Medium'
        icon='icon-regular-language-characters'
        className={`self-start shrink-0 ${isTranslationUnavailable ? 'opacity-[0.5]' : ''}`}
        isLoading={isTranslating && !hasTranslation}
        // Keep activation available to explain why translation is disabled, without retrying it.
        aria-disabled={isTranslationUnavailable || (isTranslating && !hasTranslation)}
        aria-busy={isTranslating}
        aria-label={
          isTranslating && !hasTranslation ? translation.translate('Action.Translating') : label
        }
        onClick={isTranslating && !hasTranslation ? undefined : handleClick}>
        <span className='padding-right-xsmall'>{label}</span>
      </Button>
      {hasUnavailableTranslation && unavailableSnackbarId > 0 && (
        <Snackbar
          key={unavailableSnackbarId}
          title={unavailableMessage}
          icon='icon-regular-circle-i'
          className='[&_.text-truncate-end]:text-wrap'
          shouldAutoDismiss
          autoDismissDurationMs={toastDurationTime}
          closeIconAriaLabel={translation.translateWithNamespace(
            TranslationNamespace.Controls,
            'Action.Close',
          )}
          onClose={handleSnackbarClose}
        />
      )}
    </>
  );
};

export default TicketTranslationButton;
