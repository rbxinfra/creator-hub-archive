import { useState } from 'react';
import type { QuestionnaireHostContextValue } from '../contexts/QuestionnaireHostContext';
import { useLatestQuestionnaireId } from '../utils/queries';

type TQuestionnaireV2Gate = QuestionnaireHostContextValue['questionnaireVersion'];

type TResolvedQuestionnaireKind = { universeId: number | undefined; isLegacy: boolean };

/**
 * Narrows a host's V2 gate for one universe: a Build universe keeps the legacy (V1) questionnaire
 * even when the gate is on. `isFetched` stays false until that is known. A failed lookup leaves the
 * gate as it is, and the V2 questionnaire handles the failure. Its refetch on mount resets the query
 * to pending, so the gate waits only until the first lookup since mount settles.
 *
 * The first answer for a universe is kept. The questionnaires refetch this query when they mount
 * and on every save, and a different answer would swap out a questionnaire the creator is editing.
 */
const useUniverseQuestionnaireV2Gate = (
  universeId: number | undefined,
  { isFetched, shouldUseV2 }: TQuestionnaireV2Gate,
): TQuestionnaireV2Gate => {
  const shouldResolve = isFetched && shouldUseV2;
  const { data, isPending, isFetchedAfterMount } = useLatestQuestionnaireId(universeId, {
    enabled: shouldResolve,
  });
  const [resolved, setResolved] = useState<TResolvedQuestionnaireKind | null>(null);

  let isLegacy = false;
  if (resolved && resolved.universeId === universeId) {
    ({ isLegacy } = resolved);
  } else if (shouldResolve && data) {
    isLegacy = data.isLegacyQuestionnaire === true;
    setResolved({ universeId, isLegacy });
  }

  return {
    isFetched: isFetched && !(shouldResolve && isPending && !isFetchedAfterMount),
    shouldUseV2: shouldUseV2 && !isLegacy,
  };
};

export default useUniverseQuestionnaireV2Gate;
