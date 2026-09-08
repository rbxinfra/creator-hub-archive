import { ChartAbnormalStatus } from '@rbx/analytics-ui';
import type {
  FormattedText,
  TPendingTranslationFunction,
} from '@modules/analytics-translations/types';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { AceDagExecutionErrorContext } from '../../utils/AceDagExecutionError';

const errorState = (title: FormattedText, secondary: FormattedText) => ({
  status: ChartAbnormalStatus.Error as const,
  description: title,
  secondaryDescription: secondary,
});

export const computedMetricExecutionFailed = (tPendingTranslation: TPendingTranslationFunction) =>
  errorState(
    tPendingTranslation(
      'Unable to compute formula',
      'Chart error-state title when computed metric formula execution fails',
      translationKey('Message.ComputedMetricExecutionFailedTitle', TranslationNamespace.Analytics),
    ),
    tPendingTranslation(
      'Check the formula and metric sources, then try again.',
      'Chart error-state secondary guidance when computed metric formula execution fails',
      translationKey(
        'Message.ComputedMetricExecutionFailedSecondary',
        TranslationNamespace.Analytics,
      ),
    ),
  );

const complexityExceededCopy = (
  context: AceDagExecutionErrorContext | undefined,
  tPendingTranslation: TPendingTranslationFunction,
) => {
  const complexity = context?.complexity;
  const args =
    complexity?.actual !== undefined && complexity.max !== undefined
      ? { actual: complexity.actual, max: complexity.max }
      : { actual: '—', max: '—' };
  switch (complexity?.kind) {
    case 'depth':
      return errorState(
        tPendingTranslation(
          'Formula too nested',
          'Chart error-state title when a computed metric formula exceeds ACE depth limits',
          translationKey(
            'Message.ComputedMetricFormulaTooDeepTitle',
            TranslationNamespace.Analytics,
          ),
        ),
        tPendingTranslation(
          'This formula has {actual} nested steps (max {max}). Simplify it and try again.',
          'Chart error-state secondary when a formula exceeds ACE depth limits. {actual} is measured depth; {max} is the allowed depth.',
          translationKey(
            'Message.ComputedMetricFormulaTooDeepSecondary',
            TranslationNamespace.Analytics,
          ),
          args,
        ),
      );
    case 'nodes':
      return errorState(
        tPendingTranslation(
          'Formula has too many steps',
          'Chart error-state title when a computed metric formula exceeds ACE node-count limits',
          translationKey(
            'Message.ComputedMetricFormulaTooManyStepsTitle',
            TranslationNamespace.Analytics,
          ),
        ),
        tPendingTranslation(
          'This formula has {actual} steps (max {max}). Remove unused steps or split it into multiple formulas.',
          'Chart error-state secondary when a formula exceeds ACE node-count limits. {actual} is measured node count; {max} is the allowed count.',
          translationKey(
            'Message.ComputedMetricFormulaTooManyStepsSecondary',
            TranslationNamespace.Analytics,
          ),
          args,
        ),
      );
    case 'query_nodes':
      return errorState(
        tPendingTranslation(
          'Formula uses too many sources',
          'Chart error-state title when a computed metric formula exceeds ACE source-metric limits',
          translationKey(
            'Message.ComputedMetricFormulaTooManySourcesTitle',
            TranslationNamespace.Analytics,
          ),
        ),
        tPendingTranslation(
          'This formula uses {actual} source metrics (max {max}). Remove source metrics or split it into multiple formulas.',
          'Chart error-state secondary when a formula exceeds ACE source-metric limits. {actual} is measured query-node count; {max} is the allowed count.',
          translationKey(
            'Message.ComputedMetricFormulaTooManySourcesSecondary',
            TranslationNamespace.Analytics,
          ),
          args,
        ),
      );
    case 'cost':
      return errorState(
        tPendingTranslation(
          'Formula too complex',
          'Chart error-state title when a computed metric formula exceeds ACE estimated-cost limits',
          translationKey(
            'Message.ComputedMetricFormulaTooCostlyTitle',
            TranslationNamespace.Analytics,
          ),
        ),
        tPendingTranslation(
          "This formula's estimated cost is {actual} (max {max}). Simplify it and try again.",
          'Chart error-state secondary when a formula exceeds ACE estimated-cost limits. {actual} is measured cost; {max} is the allowed cost.',
          translationKey(
            'Message.ComputedMetricFormulaTooCostlySecondary',
            TranslationNamespace.Analytics,
          ),
          args,
        ),
      );
    case 'unknown':
    case undefined:
    default:
      return errorState(
        tPendingTranslation(
          'Formula too complex',
          'Chart error-state title when a computed metric formula exceeds ACE complexity limits',
          translationKey(
            'Message.ComputedMetricFormulaTooComplexTitle',
            TranslationNamespace.Analytics,
          ),
        ),
        tPendingTranslation(
          'Simplify the formula and try again.',
          'Chart error-state secondary when a formula exceeds ACE complexity limits without a known limit kind',
          translationKey(
            'Message.ComputedMetricFormulaTooComplexSecondary',
            TranslationNamespace.Analytics,
          ),
        ),
      );
  }
};

export const computedMetricComplexityExceeded = (
  context: AceDagExecutionErrorContext | undefined,
  tPendingTranslation: TPendingTranslationFunction,
) => complexityExceededCopy(context, tPendingTranslation);
