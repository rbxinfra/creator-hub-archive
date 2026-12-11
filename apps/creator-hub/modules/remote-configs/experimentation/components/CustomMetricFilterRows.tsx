import type { FC } from 'react';
import { useCallback, useMemo } from 'react';
import { Controller, useFieldArray, useFormContext, useWatch } from 'react-hook-form';
import { RAQIV2Dimension, RAQIV2DimensionDisplayConfig } from '@rbx/creator-analytics/configured';
import { Button, Dropdown, Menu, MenuItem } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { FoundationLikeMultiSelect } from '@modules/charts-generic/components/FoundationLikeMultiSelect/FoundationLikeMultiSelect';
import { Menu as MultiSelectMenu } from '@modules/charts-generic/components/FoundationLikeMultiSelect/FoundationLikeMultiSelectMenu';
import type { RAQIV2ChartResource } from '@modules/clients/analytics';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import type { CustomMetricCategory } from '../types/CustomMetric';
import { CONTEXT_METRICS_BY_CATEGORY } from '../utils/customMetricDraft';
import type { CustomMetricDraft } from '../utils/customMetricDraft';
import {
  FILTER_DIMENSIONS_BY_CATEGORY,
  getIncompatibleFilterDimensions,
} from '../utils/customMetricOptions';
import CustomMetricDimensionValueSelect from './CustomMetricDimensionValueSelect';

type CustomMetricFilterRowsProps = {
  category: CustomMetricCategory;
  resource: RAQIV2ChartResource;
  disabled?: boolean;
};

/**
 * "Filters" section of the custom-metric drawer: an optional, repeatable list of
 * `{ dimension, values }` rows that narrow what the metric tracks. Each row is a
 * dimension dropdown (starting unselected, scoped to the category's allow-list
 * and de-duplicated against the other rows) plus a gateway-backed value
 * multi-select (disabled until a dimension is picked). Driven by
 * the drawer's nested `CustomMetricDraft` form via `useFieldArray`.
 */
const CustomMetricFilterRows: FC<CustomMetricFilterRowsProps> = ({
  category,
  resource,
  disabled = false,
}) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { control, setValue } = useFormContext<CustomMetricDraft>();
  const { fields, append, remove } = useFieldArray({ control, name: 'filters' });
  const filtersWatch = useWatch({ control, name: 'filters' });
  const calculation = useWatch({ control, name: 'calculation' });

  const contextMetrics = useMemo(() => CONTEXT_METRICS_BY_CATEGORY[category], [category]);
  // Only the dimensions the category allows AND that the selected calculation
  // supports — a penetration/participation calculation disallows the filters
  // that would collapse it toward ~1.0 (see
  // `INCOMPATIBLE_FILTER_DIMENSIONS_BY_CALCULATION`).
  const availableDimensions = useMemo(() => {
    const incompatible = getIncompatibleFilterDimensions(calculation);
    return FILTER_DIMENSIONS_BY_CATEGORY[category].filter(
      (dimension) => !incompatible.includes(dimension),
    );
  }, [category, calculation]);

  // True when the selected calculation supports no filters at all (the whole
  // section is unavailable, e.g. custom-event participation). A calculation that
  // only rules out *some* dimensions still leaves the section usable.
  const filtersUnsupported =
    availableDimensions.length === 0 && getIncompatibleFilterDimensions(calculation).length > 0;

  // A new row starts with no dimension (the creator picks one) and every row
  // needs a distinct dimension, so another row can be added only while there
  // are more available dimensions than rows.
  const hasUnusedDimension = (filtersWatch ?? []).length < availableDimensions.length;

  const dimensionLabel = (dimension: RAQIV2Dimension): string =>
    translate(RAQIV2DimensionDisplayConfig[dimension].name);

  const onAddFilter = useCallback(() => {
    append({ dimension: null, values: [] });
  }, [append]);

  const canAddFilter = !disabled && hasUnusedDimension;

  const valuesPlaceholder = translate(
    translationKey(
      'Placeholder.ExperimentCreation.CustomMetricFilterValues',
      TranslationNamespace.UniverseConfigAndExperimentation,
    ),
  );

  return (
    <div className='flex flex-col gap-medium'>
      <div className='flex flex-col gap-xxsmall'>
        <span className='text-label-medium content-emphasis'>
          {tPendingTranslation(
            'Filters',
            'Heading for the optional filters section of the custom metric drawer.',
            translationKey(
              'Label.ExperimentCreation.CustomMetricFilters',
              TranslationNamespace.UniverseConfigAndExperimentation,
            ),
          )}
        </span>
        <span className='text-body-medium content-muted'>
          {filtersUnsupported
            ? tPendingTranslation(
                'This calculation measures all enrolled users and cannot be filtered.',
                'Note shown in place of the filters controls when the selected calculation (e.g. participation) does not support any filters.',
                translationKey(
                  'Message.ExperimentCreation.CustomMetricFiltersUnsupported',
                  TranslationNamespace.UniverseConfigAndExperimentation,
                ),
              )
            : tPendingTranslation(
                'Further specify what this metric will track. This is optional.',
                'Description under the Filters heading in the custom metric drawer.',
                translationKey(
                  'Message.ExperimentCreation.CustomMetricFiltersDescription',
                  TranslationNamespace.UniverseConfigAndExperimentation,
                ),
              )}
        </span>
      </div>

      {!filtersUnsupported &&
        fields.map((fieldRow, index) => {
          const rowDimension = filtersWatch?.[index]?.dimension;
          return (
            <div key={fieldRow.id} className='flex flex-col gap-small'>
              <span className='text-label-medium content-emphasis'>
                {tPendingTranslation(
                  'Filter {number}',
                  'Label for a single filter row in the custom metric drawer (numbered).',
                  translationKey(
                    'Label.ExperimentCreation.CustomMetricFilterNumber',
                    TranslationNamespace.UniverseConfigAndExperimentation,
                  ),
                  { number: String(index + 1) },
                )}
              </span>
              <Controller
                name={`filters.${index}.dimension`}
                control={control}
                render={({ field }) => {
                  const selectable = availableDimensions.filter((dimension) => {
                    const takenElsewhere = filtersWatch?.some(
                      (row, otherIndex) => otherIndex !== index && row.dimension === dimension,
                    );
                    return !takenElsewhere || field.value === dimension;
                  });
                  return (
                    <Dropdown
                      size='Medium'
                      isDisabled={disabled}
                      value={field.value ?? undefined}
                      placeholder={translate(
                        translationKey(
                          'Placeholder.ExperimentCreation.CustomMetricFilterDimension',
                          TranslationNamespace.UniverseConfigAndExperimentation,
                        ),
                      )}
                      onValueChange={(next) => {
                        if (!isValidEnumValue(RAQIV2Dimension, next)) {
                          return;
                        }
                        field.onChange(next);
                        // A new dimension invalidates the previously selected
                        // values, so clear them.
                        setValue(`filters.${index}.values`, []);
                      }}>
                      <Menu>
                        {selectable.map((dimension) => (
                          <MenuItem
                            key={dimension}
                            value={dimension}
                            title={dimensionLabel(dimension)}
                          />
                        ))}
                      </Menu>
                    </Dropdown>
                  );
                }}
              />
              {rowDimension ? (
                <Controller
                  name={`filters.${index}.values`}
                  control={control}
                  render={({ field }) => (
                    <CustomMetricDimensionValueSelect
                      resource={resource}
                      dimension={rowDimension}
                      contextMetrics={contextMetrics}
                      multiple
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      placeholder={valuesPlaceholder}
                      isDisabled={disabled}
                    />
                  )}
                />
              ) : (
                // No dimension yet: show the value select disabled so the row's
                // shape is clear before a dimension is picked.
                <FoundationLikeMultiSelect
                  size='Medium'
                  placeholder={valuesPlaceholder}
                  value={[]}
                  isDisabled>
                  <MultiSelectMenu>{null}</MultiSelectMenu>
                </FoundationLikeMultiSelect>
              )}
              <div className='flex justify-end'>
                <Button
                  type='button'
                  variant='Utility'
                  size='Small'
                  isDisabled={disabled}
                  onClick={() => remove(index)}>
                  {tPendingTranslation(
                    'Delete',
                    'Button to remove a filter row in the custom metric drawer.',
                    translationKey(
                      'Action.ExperimentCreation.DeleteCustomMetricFilter',
                      TranslationNamespace.UniverseConfigAndExperimentation,
                    ),
                  )}
                </Button>
              </div>
            </div>
          );
        })}

      {!filtersUnsupported && (
        <Button
          type='button'
          variant='Standard'
          size='Medium'
          className='self-start'
          icon='icon-filled-plus-small'
          isDisabled={!canAddFilter}
          onClick={onAddFilter}>
          {tPendingTranslation(
            'Filter',
            'Button label to add another filter row in the custom metric drawer.',
            translationKey(
              'Action.ExperimentCreation.AddCustomMetricFilter',
              TranslationNamespace.UniverseConfigAndExperimentation,
            ),
          )}
        </Button>
      )}
    </div>
  );
};

export default CustomMetricFilterRows;
