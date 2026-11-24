import { useEffect, useEffectEvent } from 'react';
import type { SanctionsScreeningSession } from '@rbx/creator-wallets/core';
import { useLocalization } from '@rbx/intl';
import { useThemeMode } from '@rbx/settings';
import styles from './usePersonaInquiry.module.css';

/**
 * - `load`: the Persona SDK could not be loaded or set up.
 * - `inquiry`: Persona reported an error through `onError`.
 */
export interface PersonaInquiryFailure {
  source: 'load' | 'inquiry';
  error: unknown;
}

export interface PersonaInquiryHandlers {
  /** Persona is ready and about to open. */
  onReady?: () => void;
  onComplete: () => void;
  onCancel: () => void;
  onError: (failure: PersonaInquiryFailure) => void;
}

/**
 * Opens Persona's Embedded Flow modal for an inquiry the backend already created, while `session` is set. Persona
 * draws its own overlay, in the theme set variant and language that match the creator's settings. Completion only
 * means the creator submitted, so callers poll the backend for the result.
 */
export function usePersonaInquiry(
  session: SanctionsScreeningSession | null,
  { onReady, onComplete, onCancel, onError }: PersonaInquiryHandlers,
) {
  const handleReady = useEffectEvent(() => onReady?.());
  const handleComplete = useEffectEvent(onComplete);
  const handleCancel = useEffectEvent(onCancel);
  const handleError = useEffectEvent(onError);
  const { themeMode } = useThemeMode();
  const { locale } = useLocalization();
  // Read when Persona opens, so switching theme or language mid-form does not reopen it and lose the creator's input.
  const getAppearance = useEffectEvent(() => ({
    styleVariant: themeMode === 'dark' ? 'dark' : 'light',
    ...(locale ? { language: locale } : {}),
  }));
  const inquiryId = session?.inquiryId;
  const sessionToken = session?.sessionToken;

  useEffect(() => {
    if (!inquiryId || !sessionToken) {
      return undefined;
    }
    let isDisposed = false;
    let client: { destroy: () => void } | undefined;
    // Scopes the iframe styles to this embed. Persona's overlay must stay a direct child of the body: on small screens
    // its stylesheet hides every other direct child, so wrapping the overlay in our own element would hide it too.
    document.body.classList.add(styles.personaOpen);

    // Loading the SDK on demand keeps it out of the server render and the initial bundle.
    import('persona')
      .then(({ Client }) => {
        if (isDisposed) {
          return;
        }
        const personaClient = new Client({
          inquiryId,
          sessionToken,
          ...getAppearance(),
          onReady: () => {
            handleReady();
            personaClient.open();
          },
          onComplete: () => handleComplete(),
          onCancel: () => handleCancel(),
          onError: (error) => handleError({ source: 'inquiry', error }),
        });
        client = personaClient;
      })
      .catch((error: unknown) => {
        if (!isDisposed) {
          handleError({ source: 'load', error });
        }
      });

    return () => {
      isDisposed = true;
      client?.destroy();
      document.body.classList.remove(styles.personaOpen);
    };
  }, [inquiryId, sessionToken]);
}
