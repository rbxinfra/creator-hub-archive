import { useCallback, useEffect, useRef, useState } from 'react';
import type { UnifiedMatchesOfferResult, UnifiedMatchesSelectionItem } from '../selection/types';

export interface BulkOfferSubmissionItem {
  selection: UnifiedMatchesSelectionItem;
  idempotencyKey?: string;
}

interface UseBulkOfferWorkflowOptions<TTerms> {
  selections: readonly UnifiedMatchesSelectionItem[];
  licensingResults?: readonly UnifiedMatchesOfferResult[];
  includeIdempotencyKeys?: boolean;
  submitOffers: (
    items: readonly BulkOfferSubmissionItem[],
    terms: TTerms,
  ) => Promise<readonly UnifiedMatchesOfferResult[]>;
  replaceWithLicensingResults: (results: readonly UnifiedMatchesOfferResult[]) => void;
  mergeLicensingResults: (results: readonly UnifiedMatchesOfferResult[]) => void;
  dismissLicensingResults: () => void;
  onResults?: (results: readonly UnifiedMatchesOfferResult[]) => void;
  createIdempotencyKey?: () => string;
  getTermsKey?: (terms: TTerms) => string;
}

const defaultCreateIdempotencyKey = () => crypto.randomUUID();
const defaultGetTermsKey = <TTerms>(terms: TTerms) => JSON.stringify(terms) ?? 'undefined';

const useBulkOfferWorkflow = <TTerms>({
  selections,
  licensingResults,
  includeIdempotencyKeys = false,
  submitOffers,
  replaceWithLicensingResults,
  mergeLicensingResults,
  dismissLicensingResults,
  onResults,
  createIdempotencyKey = defaultCreateIdempotencyKey,
  getTermsKey = defaultGetTermsKey,
}: UseBulkOfferWorkflowOptions<TTerms>) => {
  const [submittedItems, setSubmittedItems] = useState<readonly BulkOfferSubmissionItem[]>();
  const [submittedTerms, setSubmittedTerms] = useState<TTerms>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasSubmissionError, setHasSubmissionError] = useState(false);
  const [retryingSelectionIds, setRetryingSelectionIds] = useState<readonly string[]>([]);
  const [hasRetryError, setHasRetryError] = useState(false);
  const isMountedRef = useRef(false);
  const idempotencyTermsKeyRef = useRef<string | undefined>(undefined);
  const idempotencyKeysBySelectionIdRef = useRef(new Map<string, string>());

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const resetSubmissionError = useCallback(() => {
    setHasSubmissionError(false);
  }, []);

  const submit = useCallback(
    (terms: TTerms) => {
      const nextTermsKey = getTermsKey(terms);
      if (idempotencyTermsKeyRef.current !== nextTermsKey) {
        idempotencyTermsKeyRef.current = nextTermsKey;
        idempotencyKeysBySelectionIdRef.current.clear();
      }
      const nextSubmittedItems = selections.map((selection) => {
        let idempotencyKey = idempotencyKeysBySelectionIdRef.current.get(selection.id);
        if (includeIdempotencyKeys && !idempotencyKey) {
          idempotencyKey = createIdempotencyKey();
          idempotencyKeysBySelectionIdRef.current.set(selection.id, idempotencyKey);
        }
        return {
          selection,
          ...(includeIdempotencyKeys ? { idempotencyKey } : {}),
        };
      });
      setSubmittedItems(nextSubmittedItems);
      setSubmittedTerms(terms);
      setHasSubmissionError(false);
      setIsSubmitting(true);
      void submitOffers(nextSubmittedItems, terms)
        .then((results) => {
          if (!isMountedRef.current) {
            return;
          }
          replaceWithLicensingResults(results);
          onResults?.(results);
        })
        .catch(() => {
          if (isMountedRef.current) {
            setHasSubmissionError(true);
          }
        })
        .finally(() => {
          if (isMountedRef.current) {
            setIsSubmitting(false);
          }
        });
    },
    [
      createIdempotencyKey,
      getTermsKey,
      includeIdempotencyKeys,
      onResults,
      replaceWithLicensingResults,
      selections,
      submitOffers,
    ],
  );

  const retry = useCallback(
    (selectionIds: readonly string[]) => {
      if (!submittedItems || submittedTerms === undefined || !licensingResults) {
        return;
      }
      const selectionIdsSet = new Set(selectionIds);
      const retryableSelectionIds = new Set(
        licensingResults.flatMap(({ isRetryable, selection }) =>
          isRetryable && selectionIdsSet.has(selection.id) ? [selection.id] : [],
        ),
      );
      const retryItems = submittedItems.filter(({ selection }) =>
        retryableSelectionIds.has(selection.id),
      );
      if (retryItems.length === 0) {
        return;
      }
      setRetryingSelectionIds(retryItems.map(({ selection }) => selection.id));
      setHasRetryError(false);
      void submitOffers(retryItems, submittedTerms)
        .then((results) => {
          if (!isMountedRef.current) {
            return;
          }
          mergeLicensingResults(results);
          onResults?.(results);
        })
        .catch(() => {
          if (isMountedRef.current) {
            setHasRetryError(true);
          }
        })
        .finally(() => {
          if (isMountedRef.current) {
            setRetryingSelectionIds([]);
          }
        });
    },
    [
      licensingResults,
      mergeLicensingResults,
      onResults,
      submittedItems,
      submittedTerms,
      submitOffers,
    ],
  );

  const dismiss = useCallback(() => {
    setSubmittedItems(undefined);
    setSubmittedTerms(undefined);
    idempotencyTermsKeyRef.current = undefined;
    idempotencyKeysBySelectionIdRef.current.clear();
    setRetryingSelectionIds([]);
    setHasRetryError(false);
    setHasSubmissionError(false);
    dismissLicensingResults();
  }, [dismissLicensingResults]);

  return {
    dismiss,
    hasRetryError,
    hasSubmissionError,
    isSubmitting,
    resetSubmissionError,
    retry,
    retryingSelectionIds,
    submit,
  };
};

export default useBulkOfferWorkflow;
