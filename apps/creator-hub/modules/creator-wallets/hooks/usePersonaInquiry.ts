import { useEffect, useEffectEvent } from 'react';
import type { SanctionsScreeningSession } from '@rbx/creator-wallets/core';

export interface PersonaInquiryHandlers {
  onComplete: () => void;
  onCancel: () => void;
  onError: () => void;
}

/**
 * Opens Persona's Embedded Flow modal for an inquiry the backend already created, while `session` is set. Persona
 * draws its own overlay. Completion only means the creator submitted, so callers poll the backend for the result.
 */
export function usePersonaInquiry(
  session: SanctionsScreeningSession | null,
  { onComplete, onCancel, onError }: PersonaInquiryHandlers,
) {
  const handleComplete = useEffectEvent(onComplete);
  const handleCancel = useEffectEvent(onCancel);
  const handleError = useEffectEvent(onError);
  const inquiryId = session?.inquiryId;
  const sessionToken = session?.sessionToken;

  useEffect(() => {
    if (!inquiryId || !sessionToken) {
      return undefined;
    }
    let isDisposed = false;
    let client: { destroy: () => void } | undefined;

    // Loading the SDK on demand keeps it out of the server render and the initial bundle.
    import('persona')
      .then(({ Client }) => {
        if (isDisposed) {
          return;
        }
        const personaClient = new Client({
          inquiryId,
          sessionToken,
          onReady: () => personaClient.open(),
          onComplete: () => handleComplete(),
          onCancel: () => handleCancel(),
          onError: () => handleError(),
        });
        client = personaClient;
      })
      .catch(() => {
        if (!isDisposed) {
          handleError();
        }
      });

    return () => {
      isDisposed = true;
      client?.destroy();
    };
  }, [inquiryId, sessionToken]);
}
