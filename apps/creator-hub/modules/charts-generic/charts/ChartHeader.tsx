import type { FunctionComponent, ReactElement, ReactNode } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { OverflowTitle } from '@rbx/analytics-ui';
import type { TTooltipProps } from '@rbx/foundation-ui';
import { IconButton, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import type { FormattedText } from '@modules/analytics-translations/types';
import useChartStyles from './Chart.styles';
import type ChartExportButton from './TimeSeriesChartExportButton';

export const ChartTooltip: FunctionComponent<
  Omit<TTooltipProps, 'children' | 'open' | 'onOpenChange'> & {
    children: ReactElement;
    enterTouchDelayMs?: number;
    leaveTouchDelayMs?: number;
    onClose?: () => void;
  }
> = ({
  children,
  enterTouchDelayMs = 700,
  leaveTouchDelayMs = 1500,
  onClose,
  contentClassName,
  ...props
}) => {
  const [open, setOpen] = useState(false);
  const wasOpen = useRef(false);
  const touching = useRef(false);
  const openTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(
    () => () => {
      clearTimeout(openTimer.current);
      clearTimeout(closeTimer.current);
    },
    [],
  );

  const changeOpen = useCallback(
    (nextOpen: boolean) => {
      setOpen(nextOpen);
      if (wasOpen.current && !nextOpen) {
        onClose?.();
      }
      wasOpen.current = nextOpen;
    },
    [onClose],
  );

  const onOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!touching.current) {
        changeOpen(nextOpen);
      }
    },
    [changeOpen],
  );

  const onTouchStart = useCallback(() => {
    clearTimeout(openTimer.current);
    clearTimeout(closeTimer.current);
    touching.current = true;
    if (enterTouchDelayMs === 0) {
      changeOpen(true);
    } else {
      openTimer.current = setTimeout(() => changeOpen(true), enterTouchDelayMs);
    }
  }, [changeOpen, enterTouchDelayMs]);

  const onTouchEnd = useCallback(() => {
    clearTimeout(openTimer.current);
    closeTimer.current = setTimeout(() => {
      touching.current = false;
      changeOpen(false);
    }, leaveTouchDelayMs);
  }, [changeOpen, leaveTouchDelayMs]);

  return (
    <div
      className='inline-flex'
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}>
      <Tooltip
        {...props}
        contentClassName={`max-width-[min(300px,var(--radix-tooltip-content-available-width))] [&>div]:[overflow-wrap:anywhere] [&>div>div:first-child]:text-title-medium [&>div>div:first-child]:![line-height:100%] ${contentClassName ?? ''}`}
        open={open}
        onOpenChange={onOpenChange}>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
      </Tooltip>
    </div>
  );
};

export const ChartInfoTooltip: FunctionComponent<{
  title: FormattedText;
  position: 'top-center' | 'bottom-center';
  onClose?: () => void;
}> = ({ title, position, onClose }) => (
  <div className='padding-left-small flex items-center'>
    <ChartTooltip
      title={title}
      position={position}
      hasBeak={false}
      delayDurationMs={100}
      enterTouchDelayMs={0}
      leaveTouchDelayMs={3000}
      onClose={onClose}>
      <IconButton
        icon='icon-regular-circle-i'
        ariaLabel={title}
        size='XSmall'
        variant='Utility'
        className='!size-500 [&>div]:hidden'
      />
    </ChartTooltip>
  </div>
);

export type ChartHeaderProps = {
  title: ReactNode;
  definitionTooltip?: FormattedText;
  onChartTooltipViewed?: (tooltipId: string) => void;
  exploreModeButton?: ReactNode;
  exportButton: ReactElement<typeof ChartExportButton> | null;
  chartControl?: ReactNode;
};

const ChartHeader: FunctionComponent<ChartHeaderProps> = ({
  title: titleText,
  definitionTooltip: definitionTooltipText,
  onChartTooltipViewed,
  exploreModeButton,
  exportButton,
  chartControl,
}) => {
  const {
    classes: { headerContainer, chartTitle, chartHeaderRightSideContainer },
  } = useChartStyles();

  const title =
    typeof titleText === 'string' ? (
      <div className={`${chartTitle} min-width-0`}>
        <OverflowTitle text={titleText} />
      </div>
    ) : (
      <h5 className={`${chartTitle} margin-none`}>{titleText}</h5>
    );

  const onTooltipClose = useCallback(() => {
    if (onChartTooltipViewed) {
      onChartTooltipViewed('chartInfo');
    }
  }, [onChartTooltipViewed]);

  const definitionTooltip = definitionTooltipText ? (
    <ChartInfoTooltip
      title={definitionTooltipText}
      position='bottom-center'
      onClose={onTooltipClose}
    />
  ) : null;
  const rightSideControls =
    exportButton || exploreModeButton || chartControl ? (
      <div className={chartHeaderRightSideContainer}>
        {chartControl}
        {exploreModeButton}
        {exportButton}
      </div>
    ) : null;

  return (
    <div className={headerContainer}>
      {title}
      {definitionTooltip}
      {rightSideControls}
    </div>
  );
};

export default ChartHeader;
