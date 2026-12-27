import { UniverseExperimentationAPIApi } from '@rbx/client-universe-configs-web-api/v1';
import { createClientConfiguration } from '../utils/createClientConfiguration';

// Re-export as a value (const object) — the backend metric template type enum,
// used to build/read metricConfiguration. Also carries the type of the same name.
export { MetricTemplateType } from '@rbx/client-universe-configs-web-api/v1';

// Re-export as a value (const object) — the legacy `universeGoalMetrics` metric
// enum. Used to convert the local `ExperimentMetric` at the legacy write/MDE
// boundaries (ads metrics have no member here and go via metricConfiguration).
export { UniverseExperimentMetric } from '@rbx/client-universe-configs-web-api/v1';

const configuration = createClientConfiguration('universe-configs-web-api', 'bedev2');

const client = new UniverseExperimentationAPIApi(configuration);
export { client };

export type { UniverseExperimentationAPIApi };

export type {
  // get experiment
  V1UniversesUniverseIdExperimentExperimentIdGetRequest,
  GetExperimentResponse,
  ProductExperiment,
  ExperimentProductType,
  SingleConfigExperimentConfiguration,
  MatchmakingExperimentConfiguration,
  ExperimentConfiguration,
  VariantMeta,
  // get audience
  V1UniversesUniverseIdAudiencesGetRequest,
  GetAudiencesResponse,
  Audience,
  ExperimentApiError,
  // complete experiment
  V1UniversesUniverseIdExperimentExperimentIdcompletePostRequest,
  CompleteExperimentResponse,
  // get experiment operation status
  V1UniversesUniverseIdOperationOperationIdGetRequest,
  GetExperimentOperationStatusResponse,
  ExperimentOperation,
  // create experiment
  V1UniversesUniverseIdExperimentPostOperationRequest,
  V1UniversesUniverseIdExperimentPostRequest,
  CreateExperimentResponse,
  // update experiment
  V1UniversesUniverseIdExperimentExperimentIdPatchOperationRequest,
  V1UniversesUniverseIdExperimentExperimentIdPatchRequest,
  UpdateExperimentResponse,
  // start experiment
  V1UniversesUniverseIdExperimentExperimentIdstartPostRequest,
  StartExperimentResponse,
  // get experiments
  V1UniversesUniverseIdExperimentsGetRequest,
  ListExperimentsResponse,
  ExperimentSummary,
  // metric configuration (metric set + custom metrics)
  CreateExperimentDataMetricConfiguration,
  ExperimentMetricConfigurationInputMetricSelection,
  ExperimentMetricInput,
  ExperimentMetricInputCustomMetric,
  ExperimentCustomMetricInputInlineDefinition,
  MetricFilterInput,
  // per-experiment custom metrics (read)
  V1UniversesUniverseIdExperimentExperimentIdCustomMetricsGetRequest,
  ListExperimentCustomMetricsResponse,
  ExperimentCustomMetric,
  MetricDefinitionSpec,
  MetricFilter,
  // resolved metric configuration on the experiment read (creator-experience-config#815)
  ProductExperimentMetricConfiguration,
  ExperimentMetricConfigurationMetricSelection,
  ExperimentMetricOutput,
  ExperimentCustomMetricMetricDefinition,
  // discard experiment
  V1UniversesUniverseIdExperimentExperimentIddiscardPostRequest,
  DiscardExperimentResponse,
  // MDE
  V1UniversesUniverseIdExperimentMdePostOperationRequest,
  CalculateExperimentMdeResponse,
  // Latest experiment results
  GetLatestExperimentResultsResponse,
  GetExperimentStatsResponse,
  // Targeting
  TargetingCriteria,
  RpnRule,
  RpnToken,
  RpnOperand,
  Operator,
  LiteralValue,
  // Rollout
  V1UniversesUniverseIdExperimentExperimentIdRolloutpreviewPostRequest,
  V1UniversesUniverseIdExperimentExperimentIdRolloutapplyPostRequest,
  PreviewRolloutData,
  PreviewRolloutResponse,
  ApplyRolloutData,
  ApplyRolloutResponse,
  RolloutApplyOverrides,
  RolloutConflict,
  RolloutConflictKind,
  ConfigEntryStaged,
  ConfigEntryOverride,
  ConfigEntry,
  ConfigType,
  ConfigTypeConditionalValueData,
  ConfigTypeRuleData,
  ConfigTypeRuleOrderingData,
} from '@rbx/client-universe-configs-web-api/v1';
