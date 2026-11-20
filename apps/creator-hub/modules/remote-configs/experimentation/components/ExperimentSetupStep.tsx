import type { FunctionComponent, ReactNode } from 'react';
import { useCallback, useMemo, useState } from 'react';
import type { Validate } from 'react-hook-form';
import { Controller, useController, useFormContext, useWatch } from 'react-hook-form';
import { useFlag } from '@rbx/flags';
import { Alert, Button } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import {
  Grid,
  TextField,
  FormControl,
  Select,
  MenuItem,
  Slider,
  FormLabel,
  Typography,
} from '@rbx/ui';
import {
  isCustomMetricsBackendEnabled as isCustomMetricsBackendEnabledFlag,
  isExperimentTargetingEnabled as isExperimentTargetingEnabledFlag,
  isExperimentationTemplatesEnabled as isExperimentationTemplatesEnabledFlag,
} from '@generated/flags/creatorAnalytics';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import getAnalyticsMetricDisplayConfig from '@modules/experience-analytics-shared/constants/AnalyticsMetricDisplayConfig';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import { Link } from '@modules/miscellaneous/components';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { docs } from '@modules/miscellaneous/urls/creatorHub';
import { ExperimentMetricToRAQIV2Metric } from '../../api/makeValidatedExperimentationAPI';
import {
  type ExperimentMetric,
  ExperimentProductType,
  ExperimentState,
} from '../../api/universeExperimentationClientEnums';
import type { ValidExperiment } from '../../api/validExperimentationTypes';
import type { ValidConditionRule } from '../../api/validTypes';
import ConditionRuleEditor from '../../components/ConditionRuleEditor';
import type { TargetingClauseFormData } from '../../types/FormData';
import { createDefaultClause } from '../../utils/configFormDataTransforms';
import {
  getCompletedTargetingClauses,
  hasIncompleteTargetingClause,
} from '../../utils/experimentTargetingTransforms';
import usePastExperimentsWithCustomMetrics from '../hooks/usePastExperimentsWithCustomMetrics';
import type { CustomMetric } from '../types/CustomMetric';
import type { SetupStepFormData } from '../types/FormData';
import { MetricTemplateType } from '../types/MetricTemplateType';
import ExperimentTypeTranslationKeys from '../utils/experimentTypeTranslationKeys';
import { ORDERED_DEFAULT_GOAL_METRICS } from '../utils/goalMetricOptions';
import CreationStepperButtons from './CreationStepperButtons';
import CustomMetricsCard from './CustomMetricsCard';
import ExperimentTargetingCopyModal from './ExperimentTargetingCopyModal';
import MDECardInForm from './MDECardInForm';
import MetricSetSelector from './MetricSetSelector';

// Built-in goal metrics the picker offers (widened so `.includes` accepts any
// `ExperimentMetric`). The Ads set has no picker — its goal is fixed.
const SELECTABLE_GOAL_METRICS: readonly ExperimentMetric[] = ORDERED_DEFAULT_GOAL_METRICS;

type ExperimentSetupStepProps = {
  onNext: () => void;
  onCancel: () => void;
  setExperimentType: (type: ExperimentProductType) => void;
  experiment?: ValidExperiment;
  allConditionRules: Map<string, ValidConditionRule>;
};
const ExperimentTypes = [ExperimentProductType.Configs, ExperimentProductType.Matchmaking] as const;
const experimentProductTypeByValue = new Map<string, ExperimentProductType>(
  ExperimentTypes.map((type) => [type, type]),
);

const ExperimentSetupStep: FunctionComponent<ExperimentSetupStepProps> = ({
  onNext,
  onCancel,
  setExperimentType,
  experiment,
  allConditionRules,
}) => {
  const { id: universeId } = useUniverseResource();
  const { ready: isExperimentTargetingFlagReady, value: isExperimentTargetingFlagValue } = useFlag(
    isExperimentTargetingEnabledFlag,
    { universeId },
  );
  const isExperimentTargetingEnabled =
    isExperimentTargetingFlagReady && (isExperimentTargetingFlagValue ?? false);
  const { ready: isExperimentationTemplatesFlagReady, value: isExperimentationTemplatesFlagValue } =
    useFlag(isExperimentationTemplatesEnabledFlag);
  const isExperimentationTemplatesEnabled =
    isExperimentationTemplatesFlagReady && (isExperimentationTemplatesFlagValue ?? false);
  const { ready: isCustomMetricsBackendFlagReady, value: isCustomMetricsBackendFlagValue } =
    useFlag(isCustomMetricsBackendEnabledFlag);
  const isCustomMetricsBackendEnabled =
    isCustomMetricsBackendFlagReady && (isCustomMetricsBackendFlagValue ?? false);
  const { translate, translateHTML, tPendingTranslation } = useTranslationWrapper(useTranslation());

  const validateTargetingClauses: Validate<TargetingClauseFormData[], SetupStepFormData> =
    useCallback(
      (clauses) => {
        if (!hasIncompleteTargetingClause(clauses ?? [])) {
          return true;
        }
        return tPendingTranslation(
          'Complete or remove incomplete targeting filters.',
          'Validation message when experiment targeting filter rows are partially filled.',
          translationKey(
            'Message.ExperimentCreation.IncompleteTargetingFilter',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        );
      },
      [tPendingTranslation],
    );

  const { control, handleSubmit, setValue } = useFormContext<SetupStepFormData>();

  const experimentType = useWatch({ control, name: 'type' });
  const metricTemplateType = useWatch({ control, name: 'metricTemplateType' });
  const customMetrics = useWatch({ control, name: 'customMetrics' });
  const goalCustomMetricClientId = useWatch({ control, name: 'goalCustomMetricClientId' });
  const goalMetric = useWatch({ control, name: 'goalMetric' });

  // The Ads set has a fixed goal (impressions, applied when the request is
  // built), so the goal picker is hidden and not validated for it.
  const isAdsMetricSet = metricTemplateType === MetricTemplateType.Ads;

  // The effective built-in goal is the chosen metric only while it is one of the
  // selectable built-ins — derived during render (no effect) so a goal left over
  // from an older Ads experiment simply isn't shown as selected. `validateGoalMetric`
  // applies the same membership check, so such a goal can't be submitted.
  const effectiveGoalMetric =
    goalMetric && SELECTABLE_GOAL_METRICS.includes(goalMetric) ? goalMetric : null;

  // A custom metric can be picked as the goal only when the custom metrics UI is
  // shown (metric set = Custom) AND the backend can actually persist it — so the
  // two flag states stay consistent and a custom goal is never silently dropped.
  const canSelectCustomGoalMetric =
    isExperimentationTemplatesEnabled &&
    isCustomMetricsBackendEnabled &&
    metricTemplateType === MetricTemplateType.Custom;

  const selectableCustomMetrics: CustomMetric[] = useMemo(
    () => (canSelectCustomGoalMetric ? (customMetrics ?? []) : []),
    [canSelectCustomGoalMetric, customMetrics],
  );

  // The effective custom goal: only honor the stored client id while its metric
  // is still selectable (derived during render — no effect — so a deleted metric
  // or a metric-set change simply falls back to the built-in goal). See the
  // Select value and `validateGoalMetric` below, which use the same check.
  const hasSelectableCustomGoal = selectableCustomMetrics.some(
    (metric) => metric.id === goalCustomMetricClientId,
  );

  // Past experiments (with custom metrics) the creator can copy from — fetched
  // here so CustomMetricsCard stays presentational (see its props). Only fetched
  // when the custom metrics card is actually shown to avoid a wasted N+1.
  const {
    experiments: pastExperiments,
    isLoading: isPastExperimentsLoading,
    isError: isPastExperimentsError,
  } = usePastExperimentsWithCustomMetrics({ enabled: canSelectCustomGoalMetric });

  const { field: targetingClausesField, fieldState: targetingClausesFieldState } = useController({
    control,
    name: 'targetingClauses',
    rules: {
      validate: validateTargetingClauses,
    },
  });

  const [isCopyTargetingModalOpen, setIsCopyTargetingModalOpen] = useState(false);
  const [hasAttemptedProceed, setHasAttemptedProceed] = useState(false);

  const isTargetingDisabled = !!(experiment && experiment.state !== ExperimentState.Draft);

  const targetingClauses = useMemo(
    () => targetingClausesField.value ?? [],
    [targetingClausesField.value],
  );
  const shouldConfirmCopyOverwrite =
    targetingClauses.length > 0 || targetingClausesFieldState.isDirty;
  const hasReachedTargetingClauseLimit = targetingClauses.length >= 5;
  const shouldShowIncompleteErrors =
    hasAttemptedProceed && hasIncompleteTargetingClause(targetingClauses);

  const handleUpdateClause = useCallback(
    (clauseId: string, updater: (c: TargetingClauseFormData) => TargetingClauseFormData) => {
      setHasAttemptedProceed(false);
      targetingClausesField.onChange(
        targetingClauses.map((c) => (c.id === clauseId ? updater(c) : c)),
      );
    },
    [targetingClauses, targetingClausesField],
  );

  const handleRemoveClause = useCallback(
    (clauseId: string) => {
      setHasAttemptedProceed(false);
      targetingClausesField.onChange(targetingClauses.filter((c) => c.id !== clauseId));
    },
    [targetingClauses, targetingClausesField],
  );

  const handleAddClause = useCallback(() => {
    setHasAttemptedProceed(false);
    targetingClausesField.onChange([...targetingClauses, createDefaultClause()]);
  }, [targetingClauses, targetingClausesField]);

  const handleCopyTargetingClauses = useCallback(
    (clauses: TargetingClauseFormData[]) => {
      setHasAttemptedProceed(false);
      targetingClausesField.onChange(clauses);
    },
    [targetingClausesField],
  );

  const onSubmit = useMemo(
    () =>
      handleSubmit(
        (data) => {
          const nextTargetingClauses = getCompletedTargetingClauses(data.targetingClauses);
          if (nextTargetingClauses.length !== data.targetingClauses.length) {
            setValue('targetingClauses', nextTargetingClauses, { shouldDirty: true });
          }
          onNext();
        },
        () => setHasAttemptedProceed(true),
      ),
    [handleSubmit, onNext, setValue],
  );

  // Experiment type validator
  const validateExperimentType: Validate<ExperimentProductType, SetupStepFormData> = useCallback(
    (value) => {
      if (value) {
        return true;
      }
      return translate(
        translationKey(
          'Message.ExperimentCreation.ExperimentTypeRequired',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      );
    },
    [translate],
  );

  // Experiment name field validator
  const validateExperimentName: Validate<string, SetupStepFormData> = useCallback(
    (value) => {
      const trimmedValue = value.trim();
      if (trimmedValue.length === 0) {
        return translate(
          translationKey(
            'Message.ExperimentCreation.ExperimentNameRequired',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        );
      }
      if (trimmedValue.length > 100) {
        return translate(
          translationKey(
            'Message.ExperimentCreation.ExperimentNameTooLong',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        );
      }
      if (!/^[a-zA-Z][a-zA-Z0-9._]*$/.test(trimmedValue)) {
        return translate(
          translationKey(
            'Message.ExperimentCreation.ExperimentNameMustStartWithLetter',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        );
      }
      return true;
    },
    [translate],
  );

  // Duration days validator
  const validateDurationDays: Validate<number, SetupStepFormData> = useCallback(
    (value) => {
      if (!value) {
        return translate(
          translationKey(
            'Message.ExperimentCreation.DurationDaysRequired',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        );
      }
      if (value < 14) {
        return translate(
          translationKey(
            'Message.ExperimentCreation.DurationDaysTooLow',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        );
      }
      if (value > 60) {
        return translate(
          translationKey(
            'Message.ExperimentCreation.DurationDaysTooHigh',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        );
      }
      return true;
    },
    [translate],
  );

  // Goal metric selector validator
  const validateGoalMetric: Validate<ExperimentMetric | null, SetupStepFormData> = useCallback(
    (value, formValues) => {
      // The Ads set's goal is fixed (impressions), so there is nothing to pick.
      if (formValues.metricTemplateType === MetricTemplateType.Ads) {
        return true;
      }
      // A goal is set when either a built-in metric is chosen, or a custom metric
      // goal is chosen that still exists (a stale id for a deleted metric doesn't
      // count).
      // A custom metric only counts as the goal on the Custom set — a custom id
      // left over after switching to another set (e.g. Custom → Ads) must not
      // satisfy validation, matching the write path which ignores it too.
      const hasValidCustomGoal =
        formValues.metricTemplateType === MetricTemplateType.Custom &&
        !!formValues.goalCustomMetricClientId &&
        formValues.customMetrics.some(
          (metric) => metric.id === formValues.goalCustomMetricClientId,
        );
      // A built-in goal counts only when it is one of the selectable built-ins,
      // so a goal left over from an older Ads experiment never passes validation.
      const hasValidBuiltInGoal = !!value && SELECTABLE_GOAL_METRICS.includes(value);
      if (hasValidBuiltInGoal || hasValidCustomGoal) {
        return true;
      }
      return translate(
        translationKey(
          'Message.ExperimentCreation.GoalMetricRequired',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      );
    },
    [translate],
  );

  return (
    <Grid
      container
      width='100%'
      maxWidth={900}
      direction='column'
      gap='24px'
      padding='8px'
      component='form'
      onSubmit={onSubmit}>
      {/* Experiment type selector */}
      <Grid item>
        <Controller
          name='type'
          control={control}
          rules={{
            validate: validateExperimentType,
          }}
          render={({ field }) => (
            <FormControl fullWidth>
              <Select
                {...field}
                onChange={(e) => {
                  const nextExperimentType = experimentProductTypeByValue.get(e.target.value);
                  field.onChange(e);
                  if (nextExperimentType) {
                    setExperimentType(nextExperimentType);
                    if (nextExperimentType === ExperimentProductType.Matchmaking) {
                      setValue('targetingClauses', [], { shouldDirty: true });
                    }
                  }
                }}
                disabled={!!experiment}
                data-testid='experiment-type-label'
                label={translate(
                  translationKey(
                    'Label.ExperimentCreation.ExperimentType',
                    TranslationNamespace.UniverseConfigAndExperimentation,
                  ),
                )}
                placeholder={translate(
                  translationKey(
                    'Placeholder.ExperimentCreation.ExperimentType',
                    TranslationNamespace.UniverseConfigAndExperimentation,
                  ),
                )}>
                {ExperimentTypes.map((type) => (
                  <MenuItem key={type} value={type}>
                    {translate(ExperimentTypeTranslationKeys[type])}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}
        />
      </Grid>
      {/* Experiment name */}
      <Grid item>
        <Controller
          name='name'
          control={control}
          rules={{
            validate: validateExperimentName,
          }}
          render={({ field, fieldState: { error } }) => (
            <TextField
              {...field}
              disabled={experiment && experiment.state !== ExperimentState.Draft}
              id='experiment-name-label'
              data-testid='experiment-name-label'
              fullWidth
              label={translate(
                translationKey(
                  'Label.ExperimentCreation.ExperimentName',
                  TranslationNamespace.UniverseConfigAndExperimentation,
                ),
              )}
              placeholder={translate(
                translationKey(
                  'Placeholder.ExperimentCreation.ExperimentName',
                  TranslationNamespace.UniverseConfigAndExperimentation,
                ),
              )}
              error={!!error}
              helperText={translate(
                translationKey(
                  'Message.ExperimentCreation.ExperimentNameHelperText',
                  TranslationNamespace.UniverseConfigAndExperimentation,
                ),
              )}
            />
          )}
        />
      </Grid>
      {/* Metric set selector (flag-gated) */}
      {isExperimentationTemplatesEnabled && (
        <Grid item>
          <MetricSetSelector
            disabled={!!(experiment && experiment.state !== ExperimentState.Draft)}
          />
        </Grid>
      )}
      {/* Custom metrics panel — only when the Custom metric set is selected */}
      {isExperimentationTemplatesEnabled && metricTemplateType === MetricTemplateType.Custom && (
        <Grid item>
          <CustomMetricsCard
            disabled={!!(experiment && experiment.state !== ExperimentState.Draft)}
            pastExperiments={pastExperiments}
            isPastExperimentsLoading={isPastExperimentsLoading}
            isPastExperimentsError={isPastExperimentsError}
          />
        </Grid>
      )}
      {/* Goal metric selector — not shown for the Ads set, whose goal is fixed */}
      {!isAdsMetricSet && (
        <Grid item>
          <Controller
            name='goalMetric'
            control={control}
            rules={{
              validate: validateGoalMetric,
            }}
            render={({ field, fieldState: { error } }) => (
              <FormControl fullWidth>
                <Select
                  {...field}
                  // The goal can be a built-in metric or one of the custom metrics;
                  // show whichever is selected and route the change to the matching
                  // form field. A stale custom id (metric deleted / set changed)
                  // falls back to the built-in value.
                  value={
                    (hasSelectableCustomGoal ? goalCustomMetricClientId : effectiveGoalMetric) ?? ''
                  }
                  onChange={(e) => {
                    const selected = e.target.value;
                    if (selectableCustomMetrics.some((metric) => metric.id === selected)) {
                      setValue('goalCustomMetricClientId', selected, { shouldDirty: true });
                      field.onChange(null);
                    } else {
                      setValue('goalCustomMetricClientId', null, { shouldDirty: true });
                      field.onChange(e);
                    }
                  }}
                  data-testid='goal-metric-label'
                  label={translate(
                    translationKey(
                      'Label.ExperimentCreation.GoalMetric',
                      TranslationNamespace.UniverseConfigAndExperimentation,
                    ),
                  )}
                  placeholder={translate(
                    translationKey(
                      'Placeholder.ExperimentCreation.GoalMetric',
                      TranslationNamespace.UniverseConfigAndExperimentation,
                    ),
                  )}
                  helperText={
                    error?.message ??
                    translate(
                      translationKey(
                        'Message.ExperimentCreation.GoalMetricHelperText',
                        TranslationNamespace.UniverseConfigAndExperimentation,
                      ),
                    )
                  }
                  error={!!error}>
                  {SELECTABLE_GOAL_METRICS.map((metric) => (
                    <MenuItem key={metric} value={metric}>
                      {translate(
                        getAnalyticsMetricDisplayConfig(ExperimentMetricToRAQIV2Metric[metric])
                          .localizedName,
                      )}
                    </MenuItem>
                  ))}
                  {selectableCustomMetrics.map((metric) => (
                    <MenuItem key={metric.id} value={metric.id}>
                      {metric.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
          />
        </Grid>
      )}
      {/** Planned duration selector */}
      <Grid item>
        <Controller
          name='durationDays'
          control={control}
          rules={{
            validate: validateDurationDays,
          }}
          render={({ field, fieldState: { error } }) => {
            // Different helper text based on experiment type
            let helperTextKey: string;
            switch (experimentType) {
              case ExperimentProductType.Configs:
                helperTextKey = 'Message.ExperimentCreation.DurationDaysHelperText';
                break;
              case ExperimentProductType.Matchmaking:
                helperTextKey = 'Message.ExperimentCreation.DurationDaysHelperTextMatchmaking';
                break;
              default:
                helperTextKey = 'Message.ExperimentCreation.DurationDaysHelperText';
            }
            const helperTextFallback = translate(
              translationKey(helperTextKey, TranslationNamespace.UniverseConfigAndExperimentation),
            );
            return (
              <TextField
                {...field}
                data-testid='duration-days-input'
                onChange={(e) => {
                  const { value } = e.target;
                  const intValue = parseInt(value, 10);
                  if (!Number.isNaN(intValue)) {
                    field.onChange(intValue);
                  } else {
                    field.onChange(0);
                  }
                }}
                variant='outlined'
                fullWidth
                id='Duration'
                label={translate(
                  translationKey(
                    'Label.ExperimentCreation.DurationDays',
                    TranslationNamespace.UniverseConfigAndExperimentation,
                  ),
                )}
                aria-label='Duration'
                error={!!error}
                helperText={error?.message ?? helperTextFallback}
              />
            );
          }}
        />
      </Grid>
      {/* Exposure percent slider */}
      <Grid item>
        <Controller
          name='exposurePercent'
          control={control}
          render={({ field }) => (
            <FormControl fullWidth>
              <FormLabel>
                {translate(
                  translationKey(
                    'Label.ExperimentCreation.PercentRollout',
                    TranslationNamespace.UniverseConfigAndExperimentation,
                  ),
                )}
              </FormLabel>
              <Slider
                {...field}
                aria-label='percent-rollout-slider'
                data-testid='percent-rollout-slider'
                min={1}
                max={100}
                step={1}
                valueLabelDisplay='on'
                valueLabelFormat={(value) => `${value}%`}
                color='secondary'
                marks={[
                  { value: 1, label: '1%' },
                  { value: 100, label: '100%' },
                ]}
              />
            </FormControl>
          )}
        />
        <MDECardInForm />
      </Grid>
      {/* Targeting */}
      {isExperimentTargetingEnabled && experimentType === ExperimentProductType.Configs && (
        <Grid container item direction='column' spacing={0.5}>
          <Grid item>
            <Typography variant='h3'>
              {tPendingTranslation(
                'Targeting',
                'Label for targeting in the experiment creation and review flow.',
                translationKey(
                  'Label.Targeting',
                  TranslationNamespace.UniverseConfigAndExperimentation,
                ),
              )}
            </Typography>
          </Grid>
          <Grid item>
            <Typography variant='body2' className='content-muted'>
              {tPendingTranslation(
                'Further specify who will be enrolled in the experiment. This is optional.',
                'Informational subheading below the Targeting section.',
                translationKey(
                  'Message.ExperimentCreation.TargetingDescription',
                  TranslationNamespace.UniverseConfigAndExperimentation,
                ),
              )}
            </Typography>
          </Grid>
          <Grid item className='margin-top-small'>
            <Alert severity='Info' variant='Feedback' hasCloseAffordance={false}>
              {/* One wrapper so the text and the link are a single child of the Alert. */}
              <span>
                {translateHTML(
                  translationKey(
                    'Message.ExperimentCreation.StickyAssignmentInfo',
                    TranslationNamespace.UniverseConfigAndExperimentation,
                  ),
                  [
                    {
                      opening: 'linkStart',
                      closing: 'linkEnd',
                      content: (chunks: ReactNode) => (
                        <Link href={docs.getExperimentationTargetedValuesUrl()} target='_blank'>
                          {chunks}
                        </Link>
                      ),
                    },
                  ],
                )}
              </span>
            </Alert>
          </Grid>
          {targetingClauses.length > 0 && (
            <Grid item className='margin-top-small'>
              <ConditionRuleEditor
                clauses={targetingClauses}
                onUpdateClause={handleUpdateClause}
                onRemoveClause={handleRemoveClause}
                onAddClause={handleAddClause}
                isDisabled={isTargetingDisabled}
                allowRemovingLastClause
                hideAddButton
                shouldShowIncompleteErrors={shouldShowIncompleteErrors}
                headingLabel={tPendingTranslation(
                  'Filter type',
                  'Label above experiment targeting filter rows.',
                  translationKey(
                    'Label.ExperimentCreation.FilterType',
                    TranslationNamespace.UniverseConfigAndExperimentation,
                  ),
                )}
              />
            </Grid>
          )}
          {!isTargetingDisabled && (
            <Grid item className='margin-top-small'>
              <div className='flex gap-small'>
                <Button
                  type='button'
                  variant='Standard'
                  size='Small'
                  isDisabled={hasReachedTargetingClauseLimit}
                  onClick={handleAddClause}>
                  {tPendingTranslation(
                    '+ Filter',
                    'Button label to add an experiment targeting filter.',
                    translationKey(
                      'Action.ExperimentCreation.AddTargetingFilter',
                      TranslationNamespace.UniverseConfigAndExperimentation,
                    ),
                  )}
                </Button>
                <Button
                  type='button'
                  variant='Standard'
                  size='Small'
                  isDisabled={allConditionRules.size === 0}
                  onClick={() => setIsCopyTargetingModalOpen(true)}>
                  {tPendingTranslation(
                    'Copy from Configs',
                    'Button label to copy targeting filters from an existing configs condition.',
                    translationKey(
                      'Action.ExperimentCreation.CopyTargetingFromConfigs',
                      TranslationNamespace.UniverseConfigAndExperimentation,
                    ),
                  )}
                </Button>
              </div>
            </Grid>
          )}
          <ExperimentTargetingCopyModal
            open={isCopyTargetingModalOpen}
            conditionRules={allConditionRules}
            shouldConfirmOverwrite={shouldConfirmCopyOverwrite}
            onClose={() => setIsCopyTargetingModalOpen(false)}
            onCopy={handleCopyTargetingClauses}
          />
        </Grid>
      )}
      {/* Filters (P1) */}
      {/* TODO(DSA-4646): Add filters */}
      <CreationStepperButtons onCancel={onCancel} cancelButtonVariant='contained' />
    </Grid>
  );
};

export default ExperimentSetupStep;
