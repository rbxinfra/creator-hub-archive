import { useCallback, useMemo, type ReactNode } from 'react';
import type { DefaultValues, FieldValues, Resolver, UseFormReturn } from 'react-hook-form';
import { FormProvider, useForm } from 'react-hook-form';
import { Accordion } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { useLocalStorage } from '@rbx/react-utilities';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import {
  isComboboxTypeaheadListboxTarget,
  isOpenComboboxTypeaheadTarget,
} from '@modules/charts-generic/components/ComboboxTypeahead';
import TriggerSheet from '@modules/charts-generic/components/TriggerSheet/TriggerSheet';
import type { TriggerSheetAction } from '@modules/charts-generic/components/TriggerSheet/TriggerSheet';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { FilterSectionContext, type FilterSectionOpenState } from './PersistedFilterSection';

const isOpenFilterPopupTarget = (target: EventTarget | null): boolean =>
  isOpenComboboxTypeaheadTarget(target) ||
  (target instanceof Element &&
    (target.matches('[aria-haspopup="listbox"][aria-expanded="true"]') ||
      target.closest('[role="listbox"]') !== null));

export type FilterDrawerProps<TInput extends FieldValues, TOutput> = {
  readonly children: ReactNode;
  readonly defaultValues: DefaultValues<TInput>;
  readonly getOpenValues: () => DefaultValues<TInput>;
  readonly getResetValues: () => DefaultValues<TInput>;
  readonly onApply: (values: TOutput) => void;
  readonly resolver: Resolver<TInput, unknown, TOutput>;
  readonly storageKey: string;
};

function FilterDrawer<TInput extends FieldValues, TOutput>({
  children,
  defaultValues,
  getOpenValues,
  getResetValues,
  onApply,
  resolver,
  storageKey,
}: FilterDrawerProps<TInput, TOutput>) {
  const { translate } = useTranslationWrapper(useTranslation());
  const filterByLabel = translate(
    translationKey('Action.FilterBy', TranslationNamespace.Analytics),
  );
  const applyLabel = translate(translationKey('Action.Apply', TranslationNamespace.Controls));
  const cancelLabel = translate(translationKey('Action.Cancel', TranslationNamespace.Controls));
  const closeLabel = translate(translationKey('Action.Close', TranslationNamespace.Controls));
  const resetLabel = translate(translationKey('Action.Reset', TranslationNamespace.Controls));

  const form: UseFormReturn<TInput, unknown, TOutput> = useForm<TInput, unknown, TOutput>({
    defaultValues,
    resolver,
  });
  const { handleSubmit, reset } = form;
  const [filterSectionOpenState, setFilterSectionOpenState] =
    useLocalStorage<FilterSectionOpenState>(storageKey, {});

  const handleFilterSectionOpenChange = useCallback(
    (sectionId: string, isOpen: boolean) => {
      setFilterSectionOpenState((previousState) => ({
        ...previousState,
        [sectionId]: isOpen,
      }));
    },
    [setFilterSectionOpenState],
  );

  const sectionContext = useMemo(
    () => ({
      openState: filterSectionOpenState,
      onOpenChange: handleFilterSectionOpenChange,
    }),
    [filterSectionOpenState, handleFilterSectionOpenChange],
  );

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (open) {
        reset(getOpenValues());
      }
    },
    [getOpenValues, reset],
  );

  const handleApply = useCallback(() => {
    let didApply = false;
    return handleSubmit((formValues) => {
      didApply = true;
      onApply(formValues);
    })().then(() => didApply);
  }, [handleSubmit, onApply]);

  const handleReset = useCallback(() => {
    reset(getResetValues());
  }, [getResetValues, reset]);

  const actions = useMemo<readonly TriggerSheetAction[]>(
    () => [
      { label: applyLabel, variant: 'Emphasis', onClick: handleApply },
      { label: cancelLabel, variant: 'Standard' },
      { label: resetLabel, variant: 'Utility', onClick: handleReset, closesSheet: false },
    ],
    [applyLabel, cancelLabel, handleApply, handleReset, resetLabel],
  );

  return (
    <FormProvider {...form}>
      <FilterSectionContext.Provider value={sectionContext}>
        <TriggerSheet
          buttonLabel={filterByLabel}
          closeLabel={closeLabel}
          title={filterByLabel}
          actions={actions}
          buttonIcon='icon-filled-three-bars-horizontal-narrowing'
          shouldPreventOutsideDismiss={isComboboxTypeaheadListboxTarget}
          shouldPreventEscapeDismiss={isOpenFilterPopupTarget}
          isForm
          onOpenChange={handleOpenChange}>
          <Accordion size='Medium' hasDivider>
            {children}
          </Accordion>
        </TriggerSheet>
      </FilterSectionContext.Provider>
    </FormProvider>
  );
}

export default FilterDrawer;
