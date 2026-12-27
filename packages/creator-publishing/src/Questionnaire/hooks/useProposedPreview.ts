import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocalization } from '@rbx/intl';
import { usePreviewMultiQuestionnaireV2 } from '../utils/queries';

interface TProposedQuestionnaireIds {
  mainQuestionnaireId: string;
  additionalQuestionnaireId: string;
}

interface TUseProposedPreviewOptions {
  /** Holds the request back, e.g. until the proposal shows. */
  enabled?: boolean;
  onSuccess?: () => void;
  onError?: (error: unknown) => void;
}

/** The proposed answers' rating preview, requested once per proposal and locale. */
const useProposedPreview = (
  universeId: number,
  proposal: TProposedQuestionnaireIds | null | undefined,
  { enabled = true, onSuccess, onError }: TUseProposedPreviewOptions = {},
) => {
  const { locale } = useLocalization();
  const { mutateAsync, data, isPending, isError } = usePreviewMultiQuestionnaireV2(universeId);
  const callbacksRef = useRef({ onSuccess, onError });
  useLayoutEffect(() => {
    callbacksRef.current = { onSuccess, onError };
  });
  const mainQuestionnaireId = proposal?.mainQuestionnaireId;
  const additionalQuestionnaireId = proposal?.additionalQuestionnaireId;
  // Identifies one preview request (the two questionnaire IDs plus the locale). The preview
  // mutation keeps serving the previous proposal's data until the next request resolves, so
  // anything gated on a *loaded* preview must compare against this key rather than trusting
  // `data` to belong to the current proposal.
  const requestKey =
    mainQuestionnaireId && additionalQuestionnaireId
      ? `${mainQuestionnaireId}:${additionalQuestionnaireId}:${locale ?? ''}`
      : null;
  // The key whose request last resolved; `data` belongs to the current proposal only while
  // this matches `requestKey`.
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  const request = useCallback(() => {
    if (!mainQuestionnaireId || !additionalQuestionnaireId || !requestKey) {
      return;
    }
    const key = requestKey;
    mutateAsync({
      questionnaireIds: [mainQuestionnaireId, additionalQuestionnaireId],
      localeCode: locale,
      submissionState: 'Proposed',
    }).then(
      // Mark which request the loaded preview belongs to; consumers gating on a loaded preview
      // (e.g. the mod-assist ReviewShown) compare it against the current request key.
      () => {
        setLoadedKey(key);
        callbacksRef.current.onSuccess?.();
      },
      (error: unknown) => callbacksRef.current.onError?.(error),
    );
  }, [additionalQuestionnaireId, locale, mainQuestionnaireId, mutateAsync, requestKey]);

  const requestedKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!requestKey) {
      requestedKeyRef.current = null;
      return;
    }
    if (enabled && requestedKeyRef.current !== requestKey) {
      requestedKeyRef.current = requestKey;
      request();
    }
  }, [enabled, request, requestKey]);

  return { data, isPending, isError, loadedKey, retry: request };
};

export default useProposedPreview;
