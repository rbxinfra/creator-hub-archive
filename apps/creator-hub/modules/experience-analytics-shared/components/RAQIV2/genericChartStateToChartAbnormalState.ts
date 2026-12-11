import type { ChartAbnormalStatus } from '@rbx/analytics-ui';
import {
  deriveCoreChartAbnormalState,
  getCoreRequestFailedAbnormalState,
  type CoreChartAbnormalState,
} from '@rbx/creator-analytics/core';
import type {
  FormattedText,
  TPendingTranslationFunction,
  TranslationKeyToFormattedText,
} from '@modules/analytics-translations/types';
import { brandUntranslatableText } from '@modules/analytics-translations/wrapperFunctions';
import type { GenericChartState } from '@modules/charts-generic/charts/types/ChartTypes';
import { toCoreTranslate, toCorePendingTranslation } from '../../utils/descriptorToTranslationKey';

export const requestFailed = (
  tPendingTranslation: TPendingTranslationFunction,
): {
  status: typeof ChartAbnormalStatus.Error;
  description: FormattedText;
  secondaryDescription: FormattedText;
} => {
  const core = getCoreRequestFailedAbnormalState(toCorePendingTranslation(tPendingTranslation));
  return {
    status: core.status,
    description: brandUntranslatableText(core.description),
    secondaryDescription: brandUntranslatableText(core.secondaryDescription),
  };
};

const toCreatorHubAbnormalState = (
  core: CoreChartAbnormalState,
): {
  status: ChartAbnormalStatus;
  description?: FormattedText;
  secondaryDescription?: FormattedText;
} => ({
  status: core.status,
  ...(core.description !== undefined
    ? { description: brandUntranslatableText(core.description) }
    : {}),
  ...(core.secondaryDescription !== undefined
    ? { secondaryDescription: brandUntranslatableText(core.secondaryDescription) }
    : {}),
});

const genericChartStateToChartAbnormalState = ({
  state,
  hasNoData,
  translate,
  tPendingTranslation,
}: {
  state: GenericChartState;
  hasNoData?: boolean;
  translate: TranslationKeyToFormattedText;
  tPendingTranslation: TPendingTranslationFunction;
}) => {
  const core = deriveCoreChartAbnormalState({
    state,
    hasNoData,
    translate: toCoreTranslate(translate),
    tPendingTranslation: toCorePendingTranslation(tPendingTranslation),
  });
  return core ? toCreatorHubAbnormalState(core) : undefined;
};

export default genericChartStateToChartAbnormalState;
