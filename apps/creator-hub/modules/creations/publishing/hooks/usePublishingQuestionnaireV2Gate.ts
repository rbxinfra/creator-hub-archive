import { useEffect, useState } from 'react';
import { useFlag } from '@rbx/flags';
import {
  enableProposedIarcQuestionnaire,
  enableStudioQuestionnaireV2,
  questionnaireV2Allowlist,
  questionnaireV2Q1Release,
} from '@generated/flags/contentSuitability';
import useQuestionnaireV2Gate from '@modules/experience-questionnaire/hooks/useQuestionnaireV2Gate';
import getBooleanFlagDefault from '@modules/feature-flags/getBooleanFlagDefault';

export type TPublishingQuestionnaireVersion = {
  isFetched: boolean;
  shouldUseV2: boolean;
  /** V2 only: offer a moderator's proposed answers before the steps. */
  enableProposedIarcQuestionnaire: boolean;
};

export const FLAG_TIMEOUT_MS = 3000;

// The flag defaults, which are also what a failed flag fetch resolves to.
const DEFAULT_SHOULD_USE_V2 =
  getBooleanFlagDefault(enableStudioQuestionnaireV2) &&
  (getBooleanFlagDefault(questionnaireV2Q1Release) ||
    getBooleanFlagDefault(questionnaireV2Allowlist));
const DEFAULT_ENABLE_PROPOSED =
  DEFAULT_SHOULD_USE_V2 && getBooleanFlagDefault(enableProposedIarcQuestionnaire);

// Studio's gate (useStudioQuestionnaireV2Gate), with the flag defaults if the flags stall.
const usePublishingQuestionnaireV2Gate = (): TPublishingQuestionnaireVersion => {
  const { isFetched: isPageGateFetched, shouldUseV2: isPageV2 } = useQuestionnaireV2Gate();
  const { ready: isPublishingFlagReady, value: isPublishingV2Enabled } = useFlag(
    enableStudioQuestionnaireV2,
  );
  const { ready: isProposedFlagReady, value: isProposedEnabled } = useFlag(
    enableProposedIarcQuestionnaire,
  );
  const isReady = isPageGateFetched && isPublishingFlagReady && isProposedFlagReady;
  const [hasTimedOut, setHasTimedOut] = useState(false);

  useEffect(() => {
    if (isReady) {
      return undefined;
    }
    const timeoutId = setTimeout(() => setHasTimedOut(true), FLAG_TIMEOUT_MS);
    return () => clearTimeout(timeoutId);
  }, [isReady]);

  const isFetched = isReady || hasTimedOut;
  // A timeout locks the defaults so late flags can't remount the questionnaire.
  const shouldUseV2 = hasTimedOut
    ? DEFAULT_SHOULD_USE_V2
    : isReady && isPageV2 && isPublishingV2Enabled;

  return {
    isFetched,
    shouldUseV2,
    enableProposedIarcQuestionnaire: hasTimedOut
      ? DEFAULT_ENABLE_PROPOSED
      : shouldUseV2 && isProposedEnabled === true,
  };
};

export default usePublishingQuestionnaireV2Gate;
