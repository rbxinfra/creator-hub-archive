import type { FC, KeyboardEvent, MouseEvent, ReactNode, TransitionEvent } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, IconButton } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { TChartConfiguratorMetrics } from '../../../chartConfigurator/chartConfiguratorMetricsConfig';
import type { ComputedMetric } from '../../../types/ComputedMetric';
import type {
  ComputedMetricDraft,
  SourceFilterDimensionsByMetric,
} from '../ChartConfiguratorEquationBuilder';
import ChartConfiguratorEquationBuilder from '../ChartConfiguratorEquationBuilder';
import type { ExploreModeMetricSourceFilterDrawerConfig } from '../ChartConfiguratorMetricSourceCard';

// A card surface contains an independently interactive drag handle, so it cannot
// be represented by a single Foundation Button without nesting buttons.
// oxlint-disable jsx-a11y/no-static-element-interactions
type ChartConfiguratorComputedMetricColumnProps = {
  readonly variableKey: string;
  readonly badgeLabel?: string;
  readonly metric: ComputedMetric | null;
  readonly isExpanded: boolean;
  readonly onToggleExpand: () => void;
  readonly onMetricChange: (metric: ComputedMetric | null) => void;
  readonly onRemove?: () => void;
  readonly showDoneButton?: boolean;
  readonly availableMetrics: TChartConfiguratorMetrics[];
  readonly sourceFilterResource?: ExploreModeMetricSourceFilterDrawerConfig['resource'];
  readonly sourceFilterDimensionsByMetric?: SourceFilterDimensionsByMetric;
  readonly operationsToggle: ReactNode;
  readonly headerLeadingControl?: ReactNode;
  readonly hideBadge?: boolean;
  /** Drop the editor as soon as `isExpanded` turns off instead of animating it closed. */
  readonly collapseInstantly?: boolean;
};

const ChartConfiguratorComputedMetricColumn: FC<ChartConfiguratorComputedMetricColumnProps> = ({
  variableKey,
  badgeLabel,
  metric,
  isExpanded,
  onToggleExpand,
  onMetricChange,
  onRemove,
  showDoneButton = false,
  availableMetrics,
  sourceFilterResource,
  sourceFilterDimensionsByMetric,
  operationsToggle,
  headerLeadingControl,
  hideBadge = false,
  collapseInstantly = false,
}) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const formulaLabel = tPendingTranslation(
    'Formula',
    'Badge label identifying a computed formula metric.',
    translationKey('Label.ExploreMode.Formula', TranslationNamespace.Analytics),
  );
  const untitledFormulaLabel = tPendingTranslation(
    '(Untitled formula)',
    'Default name shown for a formula that has not been named yet.',
    translationKey('Label.ExploreMode.UntitledFormula', TranslationNamespace.Analytics),
  );
  const removeColumnLabel = tPendingTranslation(
    'Reset',
    'Button label on an Explore mode metric source or formula card that removes the card from the chart configuration.',
    translationKey('Action.ExploreMode.Reset', TranslationNamespace.Analytics),
  );
  const doneLabel = translate(translationKey('Action.OK', TranslationNamespace.Controls));
  const [isEditorMounted, setIsEditorMounted] = useState(isExpanded);
  const [isEditorVisible, setIsEditorVisible] = useState(isExpanded);
  const [computedMetricDraft, setComputedMetricDraft] = useState<ComputedMetricDraft>();
  const isEditorBodyVisible = isExpanded && isEditorVisible;
  const isEditorRendered = isEditorMounted && (isExpanded || !collapseInstantly);
  useEffect(() => {
    let visibilityAnimationFrame: number | undefined;
    if (!isExpanded) {
      const collapseAnimationFrame = requestAnimationFrame(() => {
        setIsEditorVisible(false);
        if (collapseInstantly) {
          setIsEditorMounted(false);
        }
      });
      return () => cancelAnimationFrame(collapseAnimationFrame);
    }

    const mountAnimationFrame = requestAnimationFrame(() => {
      setIsEditorMounted(true);
      visibilityAnimationFrame = requestAnimationFrame(() => {
        setIsEditorVisible(true);
      });
    });
    return () => {
      cancelAnimationFrame(mountAnimationFrame);
      if (visibilityAnimationFrame !== undefined) {
        cancelAnimationFrame(visibilityAnimationFrame);
      }
    };
  }, [collapseInstantly, isExpanded]);
  const handleHeaderKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key !== 'Enter' && event.key !== ' ') {
        return;
      }
      event.preventDefault();
      onToggleExpand();
    },
    [onToggleExpand],
  );
  const stopEditorBodyClick = useCallback((event: MouseEvent<HTMLDivElement>) => {
    event.stopPropagation();
  }, []);
  const stopEditorBodyKeyDown = useCallback((event: KeyboardEvent<HTMLDivElement>) => {
    event.stopPropagation();
  }, []);
  const handleEditorTransitionEnd = useCallback(
    (event: TransitionEvent<HTMLDivElement>) => {
      if (
        event.target === event.currentTarget &&
        event.propertyName === 'grid-template-rows' &&
        !isExpanded
      ) {
        setIsEditorMounted(false);
      }
    },
    [isExpanded],
  );
  return (
    <div
      className={`flex flex-col padding-medium bg-surface-100 stroke-standard stroke-default radius-medium [transition:gap_150ms_ease]${isEditorBodyVisible ? ' gap-medium' : ' gap-none'}${isExpanded ? '' : ' cursor-pointer hover:bg-surface-200'}`}
      role={isExpanded ? undefined : 'button'}
      tabIndex={isExpanded ? undefined : 0}
      aria-label={isExpanded ? undefined : formulaLabel}
      onClick={isExpanded ? undefined : onToggleExpand}
      onKeyDown={isExpanded ? undefined : handleHeaderKeyDown}>
      <div className={`flex flex-row items-center gap-small${isExpanded ? ' cursor-pointer' : ''}`}>
        {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- callers pass a drag handle element. */}
        {headerLeadingControl}
        {!hideBadge && (
          <Badge variant='Neutral' label={badgeLabel ?? `${formulaLabel} ${variableKey}`} />
        )}
        <span className='min-width-[0px] text-body-medium content-emphasis [overflow:hidden] [text-overflow:ellipsis] [white-space:nowrap] [flex:1]'>
          {metric?.name ?? untitledFormulaLabel}
        </span>
        <IconButton
          icon='icon-regular-chevron-small-down'
          variant='Utility'
          size='Small'
          ariaLabel={formulaLabel}
          className={isExpanded ? '[transform:rotate(180deg)]' : undefined}
          onClick={(event) => {
            event.stopPropagation();
            onToggleExpand();
          }}
        />
      </div>

      {isEditorRendered && (
        <div
          className={`grid [transition:grid-template-rows_150ms_ease,opacity_150ms_ease]${isEditorBodyVisible ? ' [grid-template-rows:minmax(0,1fr)] [opacity:1]' : ' [grid-template-rows:minmax(0,0fr)] [opacity:0]'}`}
          onTransitionEnd={handleEditorTransitionEnd}
          onClick={stopEditorBodyClick}
          onKeyDown={stopEditorBodyKeyDown}>
          <div className='min-height-0 clip' inert={!isExpanded}>
            <div className='flex flex-col gap-medium'>
              {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- callers pass a Toggle element. */}
              {operationsToggle}
              <ChartConfiguratorEquationBuilder
                availableMetrics={availableMetrics}
                sourceFilterResource={sourceFilterResource}
                sourceFilterDimensionsByMetric={sourceFilterDimensionsByMetric}
                onComputedMetricChange={onMetricChange}
                onComputedMetricDraftChange={setComputedMetricDraft}
                initialComputedMetric={metric}
                initialComputedMetricDraft={computedMetricDraft}
                initiallyExpandFormula
              />
              <div className='flex items-center [justify-content:space-between]'>
                {onRemove && (
                  <Button variant='Utility' size='Small' onClick={onRemove}>
                    {removeColumnLabel}
                  </Button>
                )}
                {showDoneButton && (
                  <Button variant='Emphasis' size='Small' onClick={onToggleExpand}>
                    {doneLabel}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// oxlint-enable jsx-a11y/no-static-element-interactions
export default ChartConfiguratorComputedMetricColumn;
