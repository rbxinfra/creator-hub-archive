import { RAQIV2Dimension } from '@rbx/creator-analytics/configured';
import type { ExperimentMetric } from '../../api/universeExperimentationClientEnums';
import type {
  ValidExperimentVariantBase,
  ValidExperimentVariantsResults,
} from '../../api/validExperimentationTypes';

// Build a RAQI response from experimentVariantsResults to bypass RAQI
export const buildResultsBasedResponseForMetric = (
  metric: ExperimentMetric,
  experimentVariantsResults: ValidExperimentVariantsResults | undefined,
  orderedVariants: ReadonlyArray<ValidExperimentVariantBase>,
) => {
  const variantResults = experimentVariantsResults?.variantResults;
  if (!variantResults) {
    return { response: null };
  }

  let controlMean: number | undefined;
  variantResults.forEach((metricResults) => {
    const forMetric = metricResults.get(metric);
    if (forMetric && controlMean === undefined) {
      controlMean = forMetric.controlMean;
    }
  });

  if (controlMean === undefined) {
    return { response: null };
  }

  const values = orderedVariants.map((variant) => {
    const metricResult = variantResults.get(variant.variantId)?.get(metric);
    const value = variant.isBaseline ? controlMean : metricResult?.treatmentMean;
    return {
      breakdownValue: [{ dimension: RAQIV2Dimension.ExperimentVariant, value: variant.label }],
      dataPoints: [{ value }],
    };
  });

  return { response: { values } };
};
