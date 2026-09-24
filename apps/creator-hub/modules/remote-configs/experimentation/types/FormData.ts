import type { MatchmakingScoringConfiguration } from '@rbx/client-matchmaking-api/v1';
import type {
  ConfigurationBriefInfo,
  DefaultSignalsWeights,
} from '@modules/matchmaking/types/ConfigurationInfo';
import type { PlaceInfo } from '@modules/matchmaking/types/PlaceInfo';
import type { ValidConfigEntryValueType } from '../../api/universeConfigsClientEnums';
import type {
  ExperimentMetric,
  ExperimentProductType,
} from '../../api/universeExperimentationClientEnums';
import type { ValidExperimentConfigurationForCreation } from '../../api/validExperimentationTypes';
import type { TargetingClauseFormData } from '../../types/FormData';
import type { CustomMetric } from './CustomMetric';
import type { MetricTemplateType } from './MetricTemplateType';

export type PlaceScoringConfig = {
  placeId: number | undefined;
  matchmakingScoringConfigId: string | undefined;
  usePlatformDefault: boolean | undefined;
};

export type VariantFormDataInExperience = Pick<
  ValidExperimentConfigurationForCreation['variants'][number],
  'label' | 'weight' | 'isBaseline'
> & { value: string };

export type VariantFormDataMatchmaking = Pick<
  ValidExperimentConfigurationForCreation['variants'][number],
  'label' | 'weight' | 'isBaseline'
> & { placeScoringConfigs: Array<PlaceScoringConfig> };

export type ConfigurationStepFormDataInExperience = {
  chosenConfig: {
    key: string;
    valueType: ValidConfigEntryValueType;
    description?: string;
  } | null;
  variants: Array<VariantFormDataInExperience>;
};

export type ConfigurationStepFormDataMatchmaking = {
  matchmakingVariants: Array<VariantFormDataMatchmaking>;
};

export type SetupStepFormData = {
  type: ExperimentProductType;
  name: string;
  // Metric set / experiment template selection. Optional for now — captured in
  // the form but only surfaced behind the `isExperimentationTemplatesEnabled` flag
  // and not yet sent to the backend.
  metricTemplateType: MetricTemplateType | null;
  // Custom metrics for the experiment. Only surfaced when `metricTemplateType`
  // is `Custom` (behind the same flag). Not yet sent to the backend.
  customMetrics: CustomMetric[];
  exposurePercent: number;
  goalMetric: ExperimentMetric | null;
  // When set, the primary goal is this custom metric instead of the built-in
  // `goalMetric`. Only usable when a Custom metric set is chosen; mutually
  // exclusive with a non-null `goalMetric`.
  //
  // This references `CustomMetric.id`, which is a FRONTEND-ONLY client id (see
  // CustomMetric): it is not persisted and never sent to the backend. At submit
  // it is resolved back to the referenced metric, whose inline definition
  // becomes the first goal metric — the id itself never leaves the client.
  goalCustomMetricClientId: string | null;
  durationDays: number;
  targetingClauses: TargetingClauseFormData[];
};

export const setupStepFormDataKeys = [
  'type',
  'name',
  'metricTemplateType',
  'customMetrics',
  'exposurePercent',
  'goalMetric',
  'goalCustomMetricClientId',
  'durationDays',
  'targetingClauses',
] as const satisfies ReadonlyArray<keyof SetupStepFormData>;

export type ConfigurationStepFormData = ConfigurationStepFormDataInExperience &
  ConfigurationStepFormDataMatchmaking;

export const configurationStepFormDataKeys = [
  'chosenConfig',
  'variants',
  'matchmakingVariants',
] as const satisfies ReadonlyArray<keyof ConfigurationStepFormData>;

export type SchedulingStepFormData = {
  scheduledAt: Date | null;
};

export type ExperimentFormData = SetupStepFormData &
  ConfigurationStepFormData &
  SchedulingStepFormData;

export type ConfigurationStepFormSelectorsDataMatchmaking = {
  // the followings used in the matchmaking experiment variants configurator
  placesInfoToSelect: PlaceInfo[];
  configurationsToSelect: ConfigurationBriefInfo[];
  placesToAppliedConfigurationMap: Map<number, string>;
  isPlacesLoading: boolean;
  isLoadingPlacesWithConfigurations: boolean;
  isLoadingConfigurationsForUniverse: boolean;
  // the followings used in the matchmaking experiment variants configuration review table
  allScoringConfigs: MatchmakingScoringConfiguration[];
  defaultSignalWeights: DefaultSignalsWeights;
  placeInfoToConfigMap: Map<PlaceInfo, MatchmakingScoringConfiguration> | undefined;
};
