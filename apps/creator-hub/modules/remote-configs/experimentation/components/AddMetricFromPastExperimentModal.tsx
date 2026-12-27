import type { FC } from 'react';
import { useCallback, useMemo, useState } from 'react';
import {
  Accordion,
  AccordionItem,
  AccordionItemContent,
  AccordionItemTrigger,
  Badge,
  Button,
  Checkbox,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  Divider,
  ProgressCircle,
  SearchInput,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { CustomMetric } from '../types/CustomMetric';
import { MAX_CUSTOM_METRICS } from '../types/CustomMetric';
import type { PastExperimentWithCustomMetrics } from '../types/PastExperimentWithCustomMetrics';
import { getDisplayableFilters } from '../utils/customMetricOptions';
import useCustomMetricBadges from './useCustomMetricBadges';

const CONTROLS_NS = TranslationNamespace.Controls;

export type AddMetricFromPastExperimentModalProps = {
  open: boolean;
  experiments: PastExperimentWithCustomMetrics[];
  isLoading: boolean;
  isError: boolean;
  // How many custom metrics are already on the experiment; the modal only lets
  // the creator select up to `MAX_CUSTOM_METRICS - existingCount` more.
  existingCount: number;
  onClose: () => void;
  onAdd: (metrics: CustomMetric[]) => void;
  disabled?: boolean;
};

// Selections are keyed across experiments because a metric's id is only unique
// within its own experiment.
const selectionKey = (experimentId: string, metricId: string): string =>
  `${experimentId}:${metricId}`;

type ModalContentProps = Omit<AddMetricFromPastExperimentModalProps, 'open'>;

/**
 * Body of the "Add metric from past experiment" modal. Split out so its
 * selection state and derived work only exist while the modal is open (the
 * content is unmounted when closed), which also means each open starts with a
 * clean selection.
 */
const ModalContent: FC<ModalContentProps> = ({
  experiments,
  isLoading,
  isError,
  existingCount,
  onClose,
  onAdd,
  disabled = false,
}) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { dimensionValueLabel, primaryValueLabel } = useCustomMetricBadges();

  const [search, setSearch] = useState('');
  const [selectedKeys, setSelectedKeys] = useState<ReadonlySet<string>>(() => new Set());

  const remaining = Math.max(0, MAX_CUSTOM_METRICS - existingCount);
  const selectedCount = selectedKeys.size;
  const atLimit = selectedCount >= remaining;

  const filteredExperiments = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (query === '') {
      return experiments;
    }
    return experiments.filter((experiment) => experiment.name.toLowerCase().includes(query));
  }, [experiments, search]);

  const toggleMetric = useCallback((key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }, []);

  const handleAdd = useCallback(() => {
    if (disabled || selectedCount === 0) {
      return;
    }
    const selectedMetrics = experiments.flatMap((experiment) =>
      experiment.customMetrics.filter((metric) =>
        selectedKeys.has(selectionKey(experiment.id, metric.id)),
      ),
    );
    onAdd(selectedMetrics);
    onClose();
  }, [disabled, selectedCount, experiments, selectedKeys, onAdd, onClose]);

  const title = tPendingTranslation(
    'Add metric from past experiment',
    'Title of the modal for copying custom metrics from a past experiment.',
    translationKey(
      'Title.ExperimentCreation.AddMetricFromPastExperiment',
      TranslationNamespace.UniverseConfigAndExperimentation,
    ),
  );

  const subtitle = atLimit
    ? tPendingTranslation(
        'Limit reached. Deselect one to choose another ({count}/{max} custom metrics already added).',
        'Subtitle of the copy-metric modal once the creator has selected as many metrics as remaining slots allow.',
        translationKey(
          'Message.ExperimentCreation.CopyMetricLimitReached',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
        { count: String(existingCount), max: String(MAX_CUSTOM_METRICS) },
      )
    : remaining === 1
      ? tPendingTranslation(
          'Select up to 1 metric to copy.',
          'Subtitle of the copy-metric modal when only one more metric may be copied (singular).',
          translationKey(
            'Message.ExperimentCreation.CopyMetricSubtitleSingular',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        )
      : tPendingTranslation(
          'Select up to {count} metrics to copy.',
          'Subtitle of the copy-metric modal telling the creator how many metrics they may still copy.',
          translationKey(
            'Message.ExperimentCreation.CopyMetricSubtitle',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
          { count: String(remaining) },
        );

  const searchPlaceholder = tPendingTranslation(
    'Search experiments',
    'Placeholder for the experiment search box in the copy-metric modal.',
    translationKey(
      'Placeholder.ExperimentCreation.SearchExperiments',
      TranslationNamespace.UniverseConfigAndExperimentation,
    ),
  );

  const selectedCountLabel = (count: number): string =>
    tPendingTranslation(
      '({count} selected)',
      'Suffix on a past experiment showing how many of its metrics are selected.',
      translationKey(
        'Message.ExperimentCreation.ExperimentSelectedCount',
        TranslationNamespace.UniverseConfigAndExperimentation,
      ),
      { count: String(count) },
    );

  const addLabel = tPendingTranslation(
    'Add ({count})',
    'Confirm button in the copy-metric modal, showing how many metrics will be copied.',
    translationKey(
      'Action.ExperimentCreation.AddSelectedCustomMetrics',
      TranslationNamespace.UniverseConfigAndExperimentation,
    ),
    { count: String(selectedCount) },
  );

  const cancelLabel = translate(translationKey('Action.Cancel', CONTROLS_NS));

  const renderList = () => {
    if (isLoading) {
      return (
        <div className='flex flex-row justify-center padding-y-large'>
          <ProgressCircle
            variant='Indeterminate'
            ariaLabel={tPendingTranslation(
              'Loading experiments',
              'Accessible label for the loading spinner in the copy-metric modal.',
              translationKey(
                'Message.ExperimentCreation.LoadingExperiments',
                TranslationNamespace.UniverseConfigAndExperimentation,
              ),
            )}
          />
        </div>
      );
    }

    if (isError) {
      return (
        <p className='text-body-medium content-muted margin-none padding-y-large text-align-x-center'>
          {tPendingTranslation(
            'Something went wrong loading your experiments. Please try again.',
            'Error message shown when the copy-metric modal fails to load past experiments.',
            translationKey(
              'Message.ExperimentCreation.LoadExperimentsError',
              TranslationNamespace.UniverseConfigAndExperimentation,
            ),
          )}
        </p>
      );
    }

    if (filteredExperiments.length === 0) {
      return (
        <p className='text-body-medium content-muted margin-none padding-y-large text-align-x-center'>
          {tPendingTranslation(
            'No experiments found',
            'Empty state shown when no past experiments match the search in the copy-metric modal.',
            translationKey(
              'Message.ExperimentCreation.NoExperimentsFound',
              TranslationNamespace.UniverseConfigAndExperimentation,
            ),
          )}
        </p>
      );
    }

    return (
      <Accordion size='Medium' hasDivider>
        {filteredExperiments.map((experiment) => {
          const experimentSelectedCount = experiment.customMetrics.filter((metric) =>
            selectedKeys.has(selectionKey(experiment.id, metric.id)),
          ).length;
          return (
            <AccordionItem key={experiment.id}>
              <AccordionItemTrigger>
                <span className='text-title-large content-emphasis'>
                  {experimentSelectedCount > 0
                    ? `${experiment.name} ${selectedCountLabel(experimentSelectedCount)}`
                    : experiment.name}
                </span>
              </AccordionItemTrigger>
              <AccordionItemContent>
                <div className='flex flex-col'>
                  {experiment.customMetrics.map((metric, index) => {
                    const key = selectionKey(experiment.id, metric.id);
                    const isChecked = selectedKeys.has(key);
                    const primaryLine = primaryValueLabel(metric);
                    const displayableFilters = getDisplayableFilters(metric);
                    return (
                      <div key={metric.id} className='flex flex-col'>
                        {index > 0 && <Divider />}
                        <div className='flex flex-row items-start gap-medium padding-y-medium'>
                          <Checkbox
                            size='Medium'
                            placement='Start'
                            aria-label={metric.name}
                            isChecked={isChecked}
                            isDisabled={disabled || (atLimit && !isChecked)}
                            onCheckedChange={() => toggleMetric(key)}
                          />
                          <div className='flex flex-col gap-xsmall min-width-0'>
                            <span className='text-title-medium content-emphasis'>
                              {metric.name}
                            </span>
                            {primaryLine != null && (
                              <span className='text-body-small content-muted'>{primaryLine}</span>
                            )}
                            {displayableFilters.length > 0 && (
                              <div className='flex flex-row [flex-wrap:wrap] gap-xsmall'>
                                {displayableFilters.map((filter) => (
                                  <Badge
                                    key={filter.dimension}
                                    variant='Neutral'
                                    label={dimensionValueLabel(filter.dimension, filter.values)}
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </AccordionItemContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    );
  };

  return (
    <DialogContent className='width-full'>
      <DialogBody className='flex flex-col gap-medium'>
        <div className='flex flex-col gap-xxsmall'>
          <DialogTitle className='text-heading-medium margin-none'>{title}</DialogTitle>
          <p className='text-body-medium content-muted margin-none'>{subtitle}</p>
        </div>
        <SearchInput
          size='Medium'
          leadingIconName='icon-regular-magnifying-glass'
          aria-label={searchPlaceholder}
          placeholder={searchPlaceholder}
          value={search}
          isDisabled={disabled}
          onChange={(event) => setSearch(event.currentTarget.value)}
        />
        {renderList()}
      </DialogBody>
      <DialogFooter className='flex flex-row justify-end gap-small'>
        <Button
          type='button'
          variant='Emphasis'
          size='Medium'
          isDisabled={disabled || selectedCount === 0}
          onClick={handleAdd}>
          {addLabel}
        </Button>
        <Button type='button' variant='Standard' size='Medium' onClick={onClose}>
          {cancelLabel}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
};

/**
 * "Add metric from past experiment" modal. Lists the creator's past experiments
 * that have custom metrics (from {@link usePastExperimentsWithCustomMetrics},
 * passed in by the card), each expandable to reveal its metrics. The creator can
 * check up to the remaining metric slots and copy the selected metric
 * definitions into the current experiment via `onAdd`. Search filters the list
 * client-side by experiment name. The content is only mounted while open so a
 * closed modal does no work and each open resets the selection.
 */
const AddMetricFromPastExperimentModal: FC<AddMetricFromPastExperimentModalProps> = ({
  open,
  onClose,
  ...contentProps
}) => {
  const { translate } = useTranslationWrapper(useTranslation());

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose();
        }
      }}
      isModal
      size='Medium'
      hasCloseAffordance
      closeLabel={translate(translationKey('Action.Close', CONTROLS_NS))}>
      {open && <ModalContent onClose={onClose} {...contentProps} />}
    </Dialog>
  );
};

export default AddMetricFromPastExperimentModal;
