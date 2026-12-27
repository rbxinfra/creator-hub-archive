import type { FC } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Controller, FormProvider, useForm } from 'react-hook-form';
import {
  Button,
  Dropdown,
  IconButton,
  Menu,
  MenuItem,
  SheetActions,
  SheetBody,
  SheetContent,
  SheetRoot,
  SheetTitle,
  TextInput,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import RAQIV2ClientProvider from '@modules/experience-analytics-shared/context/RAQIV2ClientProvider';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import type { CustomMetric } from '../types/CustomMetric';
import { CustomMetricCategory, MAX_CUSTOM_METRIC_NAME_LENGTH } from '../types/CustomMetric';
import { CustomMetricCalculation } from '../types/CustomMetricCalculation';
import {
  buildAutoMetricName,
  CONTEXT_METRICS_BY_CATEGORY,
  isDraftValid,
  makeEmptyDraft,
  metricToDraft,
  PRIMARY_SELECTIONS_BY_CATEGORY,
} from '../utils/customMetricDraft';
import type { AutoMetricNameLabels, CustomMetricDraft } from '../utils/customMetricDraft';
import {
  CALCULATIONS_BY_CATEGORY,
  CUSTOM_METRIC_CATEGORY_ORDER,
  FILTER_DIMENSIONS_BY_CATEGORY,
  getIncompatibleFilterDimensions,
  isCalculationAllowedWithFilters,
} from '../utils/customMetricOptions';
import CustomMetricDimensionValueSelect from './CustomMetricDimensionValueSelect';
import CustomMetricFilterRows from './CustomMetricFilterRows';
import useCustomMetricDrawerLabels from './useCustomMetricDrawerLabels';

const CONTROLS_NS = TranslationNamespace.Controls;

export type CustomMetricDrawerProps = {
  open: boolean;
  mode: 'add' | 'edit';
  // The metric being edited; ignored for the 'add' mode.
  initialMetric?: CustomMetric;
  onClose: () => void;
  onSave: (draft: CustomMetricDraft) => void;
  disabled?: boolean;
};

type CustomMetricDrawerContentProps = Omit<CustomMetricDrawerProps, 'open'>;

/**
 * Body of the custom-metric drawer. Split out from {@link CustomMetricDrawer} so
 * the form/resource hooks only run while the sheet is open (its content is
 * unmounted when closed), which also means each open starts from a fresh form.
 * Runs its own nested react-hook-form over a {@link CustomMetricDraft} so
 * in-progress edits (and the transient superset of category fields) never touch
 * the parent experiment form; the validated draft is handed back via `onSave`
 * only when the creator hits Save. Copy lives in {@link useCustomMetricDrawerLabels}.
 */
const CustomMetricDrawerContent: FC<CustomMetricDrawerContentProps> = ({
  mode,
  initialMetric,
  onClose,
  onSave,
  disabled = false,
}) => {
  const labels = useCustomMetricDrawerLabels();
  const resource = useUniverseResource();

  const initialDraft = useMemo<CustomMetricDraft>(
    () => (mode === 'edit' && initialMetric ? metricToDraft(initialMetric) : makeEmptyDraft()),
    [mode, initialMetric],
  );

  const methods = useForm<CustomMetricDraft>({ defaultValues: initialDraft });
  const { control, setValue, setFocus, getValues, reset, watch } = methods;

  // Preserve an existing metric's name until the creator explicitly resets it.
  const [nameManuallyEdited, setNameManuallyEdited] = useState(mode === 'edit');

  const draft = watch();
  const category = draft.category;

  // Display labels (value → label) captured from the primary value dropdown so
  // the auto-generated name can show e.g. "Onboarding" instead of the stored
  // dimension value "FUNNEL_TYPE_ONBOARDING". Populated as the creator selects.
  const primaryValueLabelsRef = useRef<Record<string, string>>({});
  const resolveValueLabel = useCallback(
    (value: string): string => primaryValueLabelsRef.current[value] ?? value,
    [],
  );

  // Localized copy for the auto-generated name, mirrored into a ref so the
  // form-change subscription below always reads the latest
  // translations without needing to re-subscribe on every render.
  const autoNameLabelsRef = useRef<AutoMetricNameLabels>({
    calculationLabels: labels.calculationShortLabel,
    formatMoreFilters: labels.formatMoreFilters,
    resolveValueLabel,
  });
  autoNameLabelsRef.current = {
    calculationLabels: labels.calculationShortLabel,
    formatMoreFilters: labels.formatMoreFilters,
    resolveValueLabel,
  };

  // Keep the name in sync with the selections until the creator edits it. Driven
  // by a form-change subscription (an event, not render-derived state) so the
  // name is recomputed only when a field actually changes.
  useEffect(() => {
    // oxlint-disable-next-line react/incompatible-library -- react-hook-form watch() returns a subscription the React Compiler cannot safely memoize
    const subscription = watch((_values, { name: changedField }) => {
      // A full form reset has no field name and must preserve its supplied name.
      if (!changedField || changedField === 'name' || nameManuallyEdited) {
        return;
      }
      const nextName = buildAutoMetricName(getValues(), autoNameLabelsRef.current);
      if (getValues('name') !== nextName) {
        setValue('name', nextName);
      }
    });
    return () => subscription.unsubscribe();
  }, [watch, getValues, setValue, nameManuallyEdited]);

  const handleCategoryChange = useCallback(
    (next: string) => {
      if (!isValidEnumValue(CustomMetricCategory, next)) {
        return;
      }
      setValue('category', next);
      // Primary selections are category-specific — clear them all on switch.
      setValue('currency', null);
      setValue('funnel', null);
      setValue('funnelStep', null);
      setValue('customEvent', null);
      // Drop filters whose dimension isn't valid for the new category (a row
      // with no dimension picked yet fits any category, so it stays).
      const validDimensions = new Set<string>(FILTER_DIMENSIONS_BY_CATEGORY[next]);
      const keptFilters = getValues('filters').filter(
        (filter) => filter.dimension === null || validDimensions.has(filter.dimension),
      );
      setValue('filters', keptFilters);
    },
    [setValue, getValues],
  );

  const canSave = !disabled && isDraftValid(draft);

  const handleSave = useCallback(() => {
    const values = getValues();
    if (!isDraftValid(values)) {
      return;
    }
    onSave(values);
    onClose();
  }, [getValues, onSave, onClose]);

  const handleResetName = useCallback(() => {
    setNameManuallyEdited(false);
    setValue('name', buildAutoMetricName(getValues(), autoNameLabelsRef.current), {
      shouldDirty: true,
    });
    setFocus('name');
  }, [getValues, setValue, setFocus]);

  const handleResetAll = useCallback(() => {
    setNameManuallyEdited(mode === 'edit');
    reset(initialDraft);
  }, [reset, initialDraft, mode]);

  return (
    <RAQIV2ClientProvider>
      <FormProvider {...methods}>
        <SheetTitle className='text-heading-medium'>
          {mode === 'edit' ? labels.editTitle : labels.addTitle}
        </SheetTitle>
        <SheetBody>
          {/* 32px (size-800) between the major sections per Figma; the gap
              scale tops out at gap-xxlarge (24px) so this uses an on-token
              arbitrary value. */}
          <div className='flex flex-col gap-[var(--size-800)]'>
            <span className='text-label-large content-emphasis'>{labels.definition}</span>

            {/* The definition fields sit 24px apart (gap-xxlarge) per Figma. */}
            <div className='flex flex-col gap-xxlarge'>
              {/* Source (category) */}
              <Dropdown
                size='Medium'
                label={labels.sourceLabel}
                value={category}
                isDisabled={disabled}
                placeholder={labels.sourcePlaceholder}
                onValueChange={handleCategoryChange}>
                <Menu>
                  {CUSTOM_METRIC_CATEGORY_ORDER.map((option) => (
                    <MenuItem key={option} value={option} title={labels.categoryLabel[option]} />
                  ))}
                </Menu>
              </Dropdown>

              {/* Primary selection(s): one dimension-value dropdown per entry — a
                category can expose more than one (funnel = funnel + funnel step).
                Values fetch from the gateway; a scoped selection (funnel step)
                stays disabled until the selection it depends on is chosen. */}
              {PRIMARY_SELECTIONS_BY_CATEGORY[category].map((selection) => {
                const scopeValue = selection.scopedBy ? draft[selection.scopedBy.field] : null;
                const scopingFilter =
                  selection.scopedBy && scopeValue
                    ? [{ dimension: selection.scopedBy.dimension, values: [scopeValue] }]
                    : undefined;
                const awaitingScope = selection.scopedBy != null && !scopeValue;
                return (
                  <Controller
                    key={selection.field}
                    name={selection.field}
                    control={control}
                    render={({ field }) => (
                      <CustomMetricDimensionValueSelect
                        resource={resource}
                        dimension={selection.dimension}
                        contextMetrics={CONTEXT_METRICS_BY_CATEGORY[category]}
                        scopingFilter={scopingFilter}
                        multiple={false}
                        label={labels.primaryLabel[selection.field]}
                        value={field.value ? [field.value] : []}
                        onChange={(nextValues) => field.onChange(nextValues[0] ?? null)}
                        onValueLabelsChange={(labelsByValue) => {
                          Object.assign(primaryValueLabelsRef.current, labelsByValue);
                        }}
                        onBlur={field.onBlur}
                        placeholder={labels.primaryPlaceholder[selection.field]}
                        isDisabled={disabled || awaitingScope}
                      />
                    )}
                  />
                );
              })}

              {/* Calculation */}
              <Controller
                name='calculation'
                control={control}
                render={({ field }) => (
                  <Dropdown
                    size='Medium'
                    label={labels.calculationLabel}
                    value={field.value ?? undefined}
                    isDisabled={disabled}
                    placeholder={labels.calculationPlaceholder}
                    onValueChange={(next) => {
                      if (!isValidEnumValue(CustomMetricCalculation, next)) {
                        return;
                      }
                      field.onChange(next);
                      // Penetration/participation calculations can't be combined
                      // with certain filters (see
                      // `INCOMPATIBLE_FILTER_DIMENSIONS_BY_CALCULATION`) — drop any
                      // now-incompatible filter rows so the draft stays valid.
                      const incompatible = getIncompatibleFilterDimensions(next);
                      if (incompatible.length > 0) {
                        setValue(
                          'filters',
                          getValues('filters').filter(
                            (filter) =>
                              filter.dimension === null || !incompatible.includes(filter.dimension),
                          ),
                        );
                      }
                    }}>
                    <Menu>
                      {CALCULATIONS_BY_CATEGORY[category].map((calculation) => (
                        <MenuItem
                          key={calculation}
                          value={calculation}
                          title={labels.calculationOption[calculation]}
                          // Can't pick a penetration calculation while a filter it
                          // doesn't support is active — the creator must clear the
                          // filter first.
                          disabled={
                            disabled || !isCalculationAllowedWithFilters(calculation, draft.filters)
                          }
                        />
                      ))}
                    </Menu>
                  </Dropdown>
                )}
              />
            </div>

            <CustomMetricFilterRows category={category} resource={resource} disabled={disabled} />

            {/* Metric name */}
            <Controller
              name='name'
              control={control}
              render={({ field }) => (
                <TextInput
                  ref={field.ref}
                  size='Medium'
                  label={labels.nameLabel}
                  placeholder={labels.namePlaceholder}
                  helperText={labels.nameHint}
                  maxLength={MAX_CUSTOM_METRIC_NAME_LENGTH}
                  isDisabled={disabled}
                  value={field.value}
                  onBlur={field.onBlur}
                  onChange={(event) => {
                    setNameManuallyEdited(true);
                    field.onChange(event.currentTarget.value);
                  }}
                  trailingIconNode={
                    nameManuallyEdited ? (
                      <IconButton
                        type='button'
                        icon='icon-regular-arrow-spin-counter-clockwise'
                        ariaLabel={labels.resetName}
                        variant='Utility'
                        size='Small'
                        className='shrink-0'
                        isDisabled={disabled}
                        onClick={handleResetName}
                      />
                    ) : undefined
                  }
                />
              )}
            />
          </div>
        </SheetBody>

        <SheetActions>
          <div className='flex flex-row items-center justify-between gap-medium width-full'>
            <div className='flex flex-row items-center gap-medium'>
              <Button
                type='button'
                variant='Emphasis'
                size='Medium'
                isDisabled={!canSave}
                onClick={handleSave}>
                {labels.save}
              </Button>
              <Button type='button' variant='Standard' size='Medium' onClick={onClose}>
                {labels.cancel}
              </Button>
            </div>
            <Button
              type='button'
              variant='Utility'
              size='Medium'
              isDisabled={disabled}
              onClick={handleResetAll}>
              {labels.resetAll}
            </Button>
          </div>
        </SheetActions>
      </FormProvider>
    </RAQIV2ClientProvider>
  );
};

/**
 * Right-side "Add / Edit custom metric" panel. Source / Event type / Calculation
 * / Filters / Metric name mirror the design; the value dropdowns fetch their
 * options from the analytics query gateway (same as the analytics filter
 * drawer). The panel content is only mounted while open — see
 * {@link CustomMetricDrawerContent}.
 */
const CustomMetricDrawer: FC<CustomMetricDrawerProps> = ({ open, onClose, ...contentProps }) => {
  const { translate } = useTranslationWrapper(useTranslation());

  return (
    <SheetRoot
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose();
        }
      }}>
      {/* Only mount the content while open so a closed drawer does no work
          (the Sheet's responsive layout + the gateway/resource hooks in the
          content otherwise run for every closed instance). */}
      {open && (
        <SheetContent
          largeScreenVariant='side'
          closeLabel={translate(translationKey('Action.Close', CONTROLS_NS))}>
          <CustomMetricDrawerContent onClose={onClose} {...contentProps} />
        </SheetContent>
      )}
    </SheetRoot>
  );
};

export default CustomMetricDrawer;
