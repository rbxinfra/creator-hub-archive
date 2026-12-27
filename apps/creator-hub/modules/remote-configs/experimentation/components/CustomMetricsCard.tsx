import type { FunctionComponent } from 'react';
import { useCallback, useRef, useState } from 'react';
import { useFieldArray, useFormContext } from 'react-hook-form';
import { Badge, Button, Divider, IconButton } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { CustomMetric } from '../types/CustomMetric';
import { MAX_CUSTOM_METRICS } from '../types/CustomMetric';
import type { SetupStepFormData } from '../types/FormData';
import type { PastExperimentWithCustomMetrics } from '../types/PastExperimentWithCustomMetrics';
import { draftToMetric } from '../utils/customMetricDraft';
import type { CustomMetricDraft } from '../utils/customMetricDraft';
import {
  cloneCustomMetric,
  getDisplayableFilters,
  stripIncompatibleFilters,
} from '../utils/customMetricOptions';
import AddMetricFromPastExperimentModal from './AddMetricFromPastExperimentModal';
import CustomMetricDrawer from './CustomMetricDrawer';
import useCustomMetricBadges from './useCustomMetricBadges';

// Stable empty reference for the default `pastExperiments` prop.
const NO_PAST_EXPERIMENTS: PastExperimentWithCustomMetrics[] = [];

type CustomMetricsCardProps = {
  disabled?: boolean;
  // Past experiments (with custom metrics) the creator can copy from, fetched by
  // the consumer so this component stays presentational and provider-free.
  pastExperiments?: PastExperimentWithCustomMetrics[];
  isPastExperimentsLoading?: boolean;
  isPastExperimentsError?: boolean;
};

// Which metric (if any) the create/edit drawer is currently open for.
type DrawerState = { mode: 'add' } | { mode: 'edit'; index: number; metric: CustomMetric };

/**
 * "Custom metrics" panel shown underneath the metric set selector when the
 * creator has picked the `Custom` metric set. Guides the creator to define up
 * to {@link MAX_CUSTOM_METRICS} custom metrics: it lists the metrics they have
 * added (with edit/delete affordances) and offers a "+ Add" button that opens
 * the {@link CustomMetricDrawer} for creating or editing a single metric.
 *
 * Presentational only — it does not render its own layout wrapper, and gating
 * (flag + `metricTemplateType === Custom`) is the consumer's responsibility. The
 * metrics are captured in the form but not yet sent to the backend (UI-only
 * phase of the custom metrics & experiment templates work).
 */
const CustomMetricsCard: FunctionComponent<CustomMetricsCardProps> = ({
  disabled = false,
  pastExperiments = NO_PAST_EXPERIMENTS,
  isPastExperimentsLoading = false,
  isPastExperimentsError = false,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { dimensionValueLabel } = useCustomMetricBadges();
  const { control } = useFormContext<SetupStepFormData>();
  const { fields, append, remove, update } = useFieldArray<
    SetupStepFormData,
    'customMetrics',
    'fieldId'
  >({
    control,
    name: 'customMetrics',
    keyName: 'fieldId',
  });

  // Offer the "add from past experiment" affordance unless we've confirmed the
  // creator has no past experiments to copy from (a successful, empty load).
  // Staying visible during loading / on error keeps the modal's own loading and
  // error states reachable once the mock hook is replaced by a real query
  // (today the stub is always loaded, non-empty, and error-free).
  const canOfferPastExperiments =
    isPastExperimentsLoading || isPastExperimentsError || pastExperiments.length > 0;

  const [drawerState, setDrawerState] = useState<DrawerState | null>(null);
  const [isPastExperimentModalOpen, setIsPastExperimentModalOpen] = useState(false);

  // Monotonic counter for generating stable, unique client-side ids for newly
  // created metrics (Date.now()/Math.random() are intentionally avoided so
  // behavior stays deterministic in tests and storybook).
  const nextIdRef = useRef(0);

  const hasReachedLimit = fields.length >= MAX_CUSTOM_METRICS;

  const handleAdd = useCallback(() => {
    if (hasReachedLimit) {
      return;
    }
    setDrawerState({ mode: 'add' });
  }, [hasReachedLimit]);

  const handleEdit = useCallback(
    (index: number, metric: CustomMetric) => {
      setDrawerState({ mode: 'edit', index, metric });
    },
    [setDrawerState],
  );

  const handleCloseDrawer = useCallback(() => {
    setDrawerState(null);
  }, []);

  const handleSaveMetric = useCallback(
    (draft: CustomMetricDraft) => {
      if (!drawerState) {
        return;
      }
      if (drawerState.mode === 'add') {
        const insertionIndex = nextIdRef.current;
        nextIdRef.current += 1;
        append(draftToMetric(draft, `custom-metric-${insertionIndex}`));
      } else {
        // Carry backend provenance through the edit so a saved metric is sent
        // as an update to the original definition, not a brand-new inline metric.
        update(drawerState.index, {
          ...draftToMetric(draft, drawerState.metric.id),
          sourceDefinition: drawerState.metric.sourceDefinition,
        });
      }
    },
    [drawerState, append, update],
  );

  const handleOpenPastExperimentModal = useCallback(() => {
    if (hasReachedLimit) {
      return;
    }
    setIsPastExperimentModalOpen(true);
  }, [hasReachedLimit]);

  const handleClosePastExperimentModal = useCallback(() => {
    setIsPastExperimentModalOpen(false);
  }, []);

  // Copy the selected past-experiment metrics into the form, cloning each under
  // a fresh client id (the source ids are only unique within their experiment)
  // and never exceeding the metric limit.
  const handleAddFromPast = useCallback(
    (metrics: CustomMetric[]) => {
      const availableSlots = Math.max(0, MAX_CUSTOM_METRICS - fields.length);
      const toAppend = metrics.slice(0, availableSlots).map((metric) => {
        const newId = `custom-metric-${nextIdRef.current}`;
        nextIdRef.current += 1;
        // Drop any filter the metric's calculation doesn't support (a past
        // penetration metric may carry one) — the copy path doesn't run through
        // the drawer's live guards, so sanitize here.
        return stripIncompatibleFilters(cloneCustomMetric(metric, newId));
      });
      if (toAppend.length > 0) {
        append(toAppend);
      }
    },
    [append, fields.length],
  );

  const title = tPendingTranslation(
    'Custom metrics',
    'Heading for the custom metrics panel in the experiment create flow.',
    translationKey(
      'Title.ExperimentCreation.CustomMetrics',
      TranslationNamespace.UniverseConfigAndExperimentation,
    ),
  );

  const description =
    fields.length > 0
      ? tPendingTranslation(
          'Define up to 3 custom metrics for this experiment.',
          'Description shown in the custom metrics panel when at least one metric has been added.',
          translationKey(
            'Message.ExperimentCreation.CustomMetricsDescription',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        )
      : tPendingTranslation(
          'No custom metrics added yet. Add below to configure up to 3 metrics for this experiment.',
          'Empty-state description shown in the custom metrics panel when no metrics have been added.',
          translationKey(
            'Message.ExperimentCreation.CustomMetricsEmpty',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        );

  const addLabel = tPendingTranslation(
    '+ Add',
    'Button label to add a custom metric in the experiment create flow.',
    translationKey(
      'Action.ExperimentCreation.AddCustomMetric',
      TranslationNamespace.UniverseConfigAndExperimentation,
    ),
  );

  const addFromPastLabel = tPendingTranslation(
    '+ Add from past experiment',
    'Button label to copy custom metrics from a past experiment in the experiment create flow.',
    translationKey(
      'Action.ExperimentCreation.AddCustomMetricFromPastExperiment',
      TranslationNamespace.UniverseConfigAndExperimentation,
    ),
  );

  const editLabel = tPendingTranslation(
    'Edit metric',
    'Accessible label for the edit button on a custom metric row.',
    translationKey(
      'Action.ExperimentCreation.EditCustomMetric',
      TranslationNamespace.UniverseConfigAndExperimentation,
    ),
  );

  const deleteLabel = tPendingTranslation(
    'Delete metric',
    'Accessible label for the delete button on a custom metric row.',
    translationKey(
      'Action.ExperimentCreation.DeleteCustomMetric',
      TranslationNamespace.UniverseConfigAndExperimentation,
    ),
  );

  const countLabel = tPendingTranslation(
    '({count}/{max} metrics)',
    'Counter showing how many custom metrics have been added out of the maximum.',
    translationKey(
      'Message.ExperimentCreation.CustomMetricsCount',
      TranslationNamespace.UniverseConfigAndExperimentation,
    ),
    { count: String(fields.length), max: String(MAX_CUSTOM_METRICS) },
  );

  return (
    <section
      data-testid='custom-metrics-card'
      className='flex flex-col gap-medium radius-large bg-surface-100 stroke-thin stroke-default padding-large'>
      <div className='flex flex-col gap-xxsmall'>
        <h3 className='text-heading-medium content-emphasis margin-none'>{title}</h3>
        <p className='text-body-medium content-muted margin-none'>{description}</p>
      </div>

      {fields.length > 0 && (
        <div className='flex flex-col'>
          {fields.map((field, index) => (
            <div key={field.fieldId} className='flex flex-col'>
              {index > 0 && <Divider />}
              <div className='flex flex-row items-center justify-between gap-medium padding-y-medium'>
                <div className='flex flex-col gap-xsmall min-width-0'>
                  <span className='text-body-large content-emphasis'>{field.name}</span>
                  {getDisplayableFilters(field).length > 0 && (
                    <div className='flex flex-row [flex-wrap:wrap] gap-xsmall'>
                      {getDisplayableFilters(field).map((filter) => (
                        <Badge
                          // A dimension appears at most once per metric, so it is
                          // a stable, unique key across the filter chips.
                          key={filter.dimension}
                          variant='Neutral'
                          label={dimensionValueLabel(filter.dimension, filter.values)}
                        />
                      ))}
                    </div>
                  )}
                </div>
                <div className='flex flex-row items-center gap-small shrink-0'>
                  <IconButton
                    type='button'
                    variant='Utility'
                    size='Small'
                    icon='icon-regular-pencil'
                    ariaLabel={editLabel}
                    isDisabled={disabled}
                    onClick={() => handleEdit(index, field)}
                  />
                  <IconButton
                    type='button'
                    variant='Utility'
                    size='Small'
                    icon='icon-regular-trash-can'
                    ariaLabel={deleteLabel}
                    isDisabled={disabled}
                    onClick={() => remove(index)}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className='flex flex-row items-center justify-between gap-medium'>
        <div className='flex flex-row items-center gap-small'>
          <Button
            type='button'
            variant='Standard'
            size='Small'
            isDisabled={disabled || hasReachedLimit}
            onClick={handleAdd}>
            {addLabel}
          </Button>
          {canOfferPastExperiments && (
            <Button
              type='button'
              variant='Utility'
              size='Small'
              isDisabled={disabled || hasReachedLimit}
              onClick={handleOpenPastExperimentModal}>
              {addFromPastLabel}
            </Button>
          )}
        </div>
        {fields.length > 0 && <span className='text-body-medium content-muted'>{countLabel}</span>}
      </div>

      <CustomMetricDrawer
        open={drawerState !== null}
        mode={drawerState?.mode ?? 'add'}
        initialMetric={drawerState?.mode === 'edit' ? drawerState.metric : undefined}
        onClose={handleCloseDrawer}
        onSave={handleSaveMetric}
        disabled={disabled}
      />

      <AddMetricFromPastExperimentModal
        open={isPastExperimentModalOpen}
        experiments={pastExperiments}
        isLoading={isPastExperimentsLoading}
        isError={isPastExperimentsError}
        existingCount={fields.length}
        onClose={handleClosePastExperimentModal}
        onAdd={handleAddFromPast}
        disabled={disabled}
      />
    </section>
  );
};

export default CustomMetricsCard;
