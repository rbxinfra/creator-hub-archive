// oxlint-disable rbx/no-unwrapped-react-text -- allow nodes to be rendered as children
import type { FC } from 'react';
import React, { useMemo, memo } from 'react';
import { clsx, Icon, SystemBanner, type TSystemBannerProps } from '@rbx/foundation-ui';
import { ChartIsInAbnormalStateProvider } from '../context/ChartIsInAbnormalStateContext';
import useMediaQuery, { breakpointDown } from '../utils/useMediaQuery';
import { useChartCardDragDropOptions } from './ChartCardDragDropContext';
import ChartCardHeaderActions, { type ChartCardHeaderAction } from './ChartCardHeaderActions';
import { useChartCardSlots, type ChartCardSlots } from './ChartCardSlotsContext';
import type { ChartPlaceholderProps } from './ChartPlaceholder';
import ChartPlaceholder from './ChartPlaceholder';
import InfoTooltipIcon from './InfoTooltipIcon';
import OverflowTitle from './OverflowTitle';

const CardClassName =
  'relative clip radius-[var(--size-300)] stroke-standard [transition-property:border-color,box-shadow] duration-100';
const DraggingCardClassName =
  '[border-color:var(--color-action-emphasis-background)] [box-shadow:0_0_0_1px_var(--color-action-emphasis-background)]';

export type ChartCardProps = {
  titleLabel: string;
  titleTooltipLabel?: string;
  titleSuffix?: React.ReactNode;
  subTitle?: React.ReactNode;
  /** Optional chart control (e.g. date range dropdown) rendered separately for mobile layout */
  chartControl?: React.ReactNode;
  footerContent?: React.ReactNode;
  secondaryAction?: {
    label: string;
    onClick: () => void;
    tooltip?: string;
    /** When provided, render Wrapper around the secondary action */
    Wrapper?: FC<React.PropsWithChildren>;
  };
  downloadAction?: {
    onClick: () => void;
    tooltip?: string;
  };
  /** Structured chart header actions. Preferred over legacy secondary/download/overflow props. */
  headerActionItems?: readonly ChartCardHeaderAction[];
  /** Replaces the full header actions region. When set, legacy action props are ignored. */
  headerActions?: React.ReactNode;
  /** When provided, renders in the header actions area and hides the download button (download should be inside the menu). */
  overflowMenuContent?: React.ReactNode;
  abnormalState?: ChartPlaceholderProps;
  chartBanner?: TSystemBannerProps;
  /** Fills the parent's height, so cards side by side in a row end at the same line. */
  fillHeight?: boolean;
  /**
   * Per-card override for decoration slots (e.g. ownership watermark).
   * When a slot is provided here, it takes precedence over the value
   * supplied by the nearest `ChartCardSlotsProvider`; omitted fields
   * fall back to the provider value, and fully-omitted `slots` falls
   * back entirely to context. This keeps `analytics-ui` free of product
   * dependencies while still letting individual call sites swap in a
   * stand-in (stories, tests) or opt a single card out (`slots={{}}`).
   */
  slots?: ChartCardSlots;
};

const ChartCard: FC<React.PropsWithChildren<ChartCardProps>> = ({
  children,
  titleLabel,
  titleTooltipLabel,
  titleSuffix,
  subTitle,
  chartControl,
  headerActionItems,
  headerActions,
  downloadAction,
  overflowMenuContent,
  secondaryAction,
  footerContent,
  abnormalState,
  chartBanner,
  fillHeight = false,
  slots,
}) => {
  const isCompactView = useMediaQuery(breakpointDown('Medium'));
  const dragDropOptions = useChartCardDragDropOptions();
  // Per-instance `slots` wins over context; if the caller omits a field,
  // we fall back to the provider value (or undefined, which renders as
  // nothing). Kept as a plain destructure -- no useMemo needed because
  // the values flow straight into JSX and React already bails out of
  // re-rendering unchanged children.
  const contextSlots = useChartCardSlots();
  const watermarkSlot = slots?.watermark ?? contextSlots.watermark;

  const title = useMemo(() => {
    const isDownloadDisabled = !!abnormalState;
    const hasHeaderActionsOverride = headerActions !== undefined;
    const legacyActions: ChartCardHeaderAction[] = [];
    if (secondaryAction) {
      legacyActions.push({
        id: 'secondary',
        kind: 'button',
        label: secondaryAction.label,
        onClick: secondaryAction.onClick,
        tooltip: secondaryAction.tooltip,
        renderButton: secondaryAction.Wrapper
          ? ({ defaultButton }) => {
              const Wrapper = secondaryAction.Wrapper;
              return Wrapper ? <Wrapper>{defaultButton}</Wrapper> : defaultButton;
            }
          : undefined,
      });
    }
    if (!overflowMenuContent && downloadAction) {
      legacyActions.push({
        id: 'download',
        kind: 'button',
        label: downloadAction.tooltip ?? '',
        onClick: downloadAction.onClick,
        tooltip: downloadAction.tooltip,
        icon: <Icon name='icon-regular-arrow-down-to-line' size='Medium' />,
        disabled: isDownloadDisabled,
        testId: 'chart-download-button',
      });
    }
    if (overflowMenuContent) {
      legacyActions.push({
        id: 'legacy-overflow-menu',
        kind: 'custom',
        label: 'Overflow menu',
        render: () => overflowMenuContent,
      });
    }
    const resolvedActionItems = headerActionItems ?? legacyActions;
    const shouldRenderAtLeastOneAction = hasHeaderActionsOverride
      ? headerActions !== null && headerActions !== false
      : resolvedActionItems.length > 0;

    return (
      <div className='flex flex-col gap-small medium:flex-row medium:justify-between'>
        <h6 className='flex items-center gap-xsmall min-width-0 min-height-[34px] margin-none text-heading-small content-emphasis'>
          {isCompactView ? (
            <span className='min-width-0 [overflow-wrap:anywhere]'>{titleLabel}</span>
          ) : (
            <OverflowTitle text={titleLabel} />
          )}
          {titleTooltipLabel ? <InfoTooltipIcon tooltip={titleTooltipLabel} size='Medium' /> : null}
          {titleSuffix}
        </h6>
        {shouldRenderAtLeastOneAction && (
          <div className='flex items-center gap-small self-start shrink-0'>
            {hasHeaderActionsOverride ? (
              headerActions
            ) : (
              <ChartCardHeaderActions actions={resolvedActionItems} />
            )}
          </div>
        )}
      </div>
    );
  }, [
    abnormalState,
    downloadAction,
    headerActionItems,
    headerActions,
    isCompactView,
    overflowMenuContent,
    secondaryAction,
    titleLabel,
    titleSuffix,
    titleTooltipLabel,
  ]);

  const mobileControls = useMemo(() => {
    if (!isCompactView || !chartControl) {
      return null;
    }

    return (
      <div className='flex wrap items-center gap-small padding-top-small padding-x-xxlarge medium:hidden'>
        {chartControl}
      </div>
    );
  }, [chartControl, isCompactView]);

  return (
    <div
      className={clsx(
        CardClassName,
        dragDropOptions?.isDragging ? DraggingCardClassName : 'stroke-default',
        fillHeight && 'height-full',
      )}>
      {/*
        Slot for an overlay decoration (currently used for the ownership
        watermark in creator-hub). The slot node is expected to be
        self-positioning (`position: absolute; inset: 0;
        pointer-events: none`) and to blanket the whole card so the card
        root stays `position: relative`. Rendered here rather than inside
        the content area so the overlay covers the header and footer too.
        Renders nothing when no slot is provided -- analytics-ui has no
        product dependency on the watermark implementation itself.
      */}
      {watermarkSlot}
      <div className='flex items-center padding-x-xxlarge padding-top-xxlarge'>
        <div className='grow-1 max-width-full'>
          {title}
          {subTitle}
        </div>
      </div>
      {mobileControls}
      {chartBanner && (
        <div className='padding-y-medium padding-x-xxlarge'>
          {/* oxlint-disable-next-line typescript/no-deprecated -- SystemBanner is the shape of the public `chartBanner` prop; migrating to Alert is a breaking API change tracked separately. */}
          <SystemBanner {...chartBanner} />
        </div>
      )}
      <div className='padding-top-small padding-x-large padding-bottom-xxlarge'>
        <ChartIsInAbnormalStateProvider value={!!abnormalState}>
          {children}
        </ChartIsInAbnormalStateProvider>
        {!abnormalState && footerContent ? (
          <div className='inline-flex items-center padding-top-large padding-x-small'>
            {footerContent}
          </div>
        ) : null}
        {abnormalState ? <ChartPlaceholder {...abnormalState} /> : null}
      </div>
    </div>
  );
};

export default memo(ChartCard);
