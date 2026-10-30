import { ExperimentState } from '../../api/universeExperimentationClientEnums';
import type { ResultsBannerFacts } from './bannerFacts';

// Banner letters refer to the banner rules in the results and banners revamp spec
// (creator-experience-config: docs/handbook/technical-specification/experiment-results-and-banners-revamp.md).
export type BannerId =
  | 'srm' // E
  | 'harmDetected' // B
  | 'earlyMonitoring' // C
  | 'ehdInsufficientSample' // D
  | 'cancelled' // A6
  | 'stopped' // A5
  | 'significant' // A3
  | 'noSignificance' // A4
  | 'significantSoFar' // A2
  | 'notSignificantYet'; // A1

export type BannerAction = 'learnMore' | 'makeDecision';

export type BannerRule<F> = {
  id: BannerId;
  when: (facts: F) => boolean;
  exclusive?: boolean; // the first matching exclusive rule wins, and nothing else shows
  group?: 'status'; // within a group, only the first matching rule shows
  actions?: BannerAction[];
};

export type BannerSpec = {
  id: BannerId;
  actions: BannerAction[];
};

/**
 * Evaluates one page's ordered rule list. The first matching exclusive rule wins. Otherwise every
 * matching rule shows in list order, keeping only the first match per group.
 */
export const evaluateBannerRules = <F extends { durationMet?: boolean }>(
  rules: ReadonlyArray<BannerRule<F>>,
  facts: F,
): BannerSpec[] => {
  const exclusive = rules.find((rule) => rule.exclusive && rule.when(facts));
  const matched = exclusive
    ? [exclusive]
    : rules.filter((rule) => !rule.exclusive && rule.when(facts));
  const usedGroups = new Set<string>();
  return matched
    .filter((rule) => {
      if (!rule.group) {
        return true;
      }
      if (usedGroups.has(rule.group)) {
        return false;
      }
      usedGroups.add(rule.group);
      return true;
    })
    .map((rule) => ({
      id: rule.id,
      // "Make decision" never shows before the planned duration.
      actions: (rule.actions ?? []).filter(
        (action) => action !== 'makeDecision' || facts.durationMet === true,
      ),
    }));
};

// The significance banners (A1–A6) give way to the early-harm banners, and wait while enrollment
// is pending or bad.
const showsResultsStatus = (facts: ResultsBannerFacts) =>
  !facts.ehd && (facts.enrollment === 'ok' || facts.enrollment === 'notChecked');

const status = (
  id: BannerId,
  when: (facts: ResultsBannerFacts) => boolean,
  actions?: BannerAction[],
): BannerRule<ResultsBannerFacts> => ({
  id,
  group: 'status',
  actions,
  when: (facts) => showsResultsStatus(facts) && when(facts),
});

const isRunning = (facts: ResultsBannerFacts) => facts.state === ExperimentState.Running;

export const resultsTabRules: ReadonlyArray<BannerRule<ResultsBannerFacts>> = [
  { id: 'srm', exclusive: true, when: (f) => f.srm, actions: ['learnMore'] },
  { id: 'harmDetected', when: (f) => f.ehd && f.harmDetected },
  { id: 'earlyMonitoring', when: (f) => f.ehd && !f.harmDetected },
  {
    id: 'ehdInsufficientSample',
    when: (f) => f.ehd && !f.sufficientSample,
    actions: ['learnMore'],
  },
  status('cancelled', (f) => f.state === ExperimentState.Cancelled),
  status('stopped', (f) => f.state === ExperimentState.Completed),
  status('significant', (f) => isRunning(f) && f.durationMet && f.significance === 'significant', [
    'makeDecision',
  ]),
  status(
    'noSignificance',
    (f) => isRunning(f) && f.durationMet && f.significance === 'notSignificant',
    ['makeDecision'],
  ),
  status(
    'significantSoFar',
    (f) => isRunning(f) && !f.durationMet && f.significance === 'significant',
  ),
  status(
    'notSignificantYet',
    (f) => isRunning(f) && !f.durationMet && f.significance === 'notSignificant',
  ),
];

export const detailsTabRules: ReadonlyArray<BannerRule<ResultsBannerFacts>> = [
  { id: 'srm', exclusive: true, when: (f) => f.srm, actions: ['learnMore'] },
];
