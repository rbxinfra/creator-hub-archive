import type { CSSProperties, FC } from 'react';
import React, { useCallback, useMemo } from 'react';
import { makeStyles, Tooltip } from '@rbx/ui';
import { getChartThemedColors } from '../color';
import { useActivatedAnnotation } from '../context/ActivatedAnnotationContext';
import type { ChartPlotPosition } from '../highchart-options/annotationsOptions';
import type {
  AnnotationTooltipClickHandler,
  AnnotationWithPosition,
  FormatXForAnnotationTooltip,
} from '../types/Annotation';
import AnnotationIconWithTooltip from './AnnotationIconWithTooltip';
import getViewPositionLeft from './getViewPositionLeft';
import getXAxisTooltipProps from './getXAxisTooltipProps';
import { dimmedAnnotationOpacity } from './opacity';
import RangeAnnotationCurtain, { isRangeAnnotation } from './RangeAnnotationCurtain';
import { annotationZIndex } from './z-index';

const useStyles = makeStyles()(() => {
  return {
    annotationContainer: {
      display: 'flex',
      position: 'absolute',
      transition: '0.2s ease',
      transitionProperty: 'opacity',
      zIndex: annotationZIndex,
    },
    dimmed: {
      opacity: dimmedAnnotationOpacity,
    },
  };
});

type IndividualAnnotationProps = {
  annotation: AnnotationWithPosition;
  chartPlotPosition: ChartPlotPosition;
  formatXForAnnotationTooltip?: FormatXForAnnotationTooltip;
  onAnnotationTooltipClick?: AnnotationTooltipClickHandler;
};

const IndividualAnnotation: FC<IndividualAnnotationProps> = ({
  annotation,
  chartPlotPosition,
  formatXForAnnotationTooltip,
  onAnnotationTooltipClick,
}) => {
  const {
    classes: { annotationContainer, dimmed },
    cx,
    theme,
  } = useStyles();
  const { activeAnnotationId, interactionDisabled, updateActiveAnnotationId } =
    useActivatedAnnotation();
  const active = annotation.id === activeAnnotationId;

  const {
    left: chartPlotLeft,
    top: chartPlotTop,
    width: chartPlotWidth,
    height: chartPlotHeight,
  } = chartPlotPosition;

  const containerPositionStyle: CSSProperties = useMemo(
    () => ({
      left:
        chartPlotLeft +
        getViewPositionLeft({ annotationPosition: annotation, upperBound: chartPlotWidth }),
      top: chartPlotTop,
      transform: 'translateX(-50%)',
      pointerEvents: interactionDisabled ? 'none' : undefined,
    }),
    [annotation, chartPlotLeft, chartPlotTop, chartPlotWidth, interactionDisabled],
  );

  const curtain = useMemo(() => {
    if (isRangeAnnotation(annotation) && annotation.rangeAnnotationConfig?.curtainStayOnChart) {
      return (
        <RangeAnnotationCurtain annotation={annotation} chartPlotPosition={chartPlotPosition} />
      );
    }

    if (!active) {
      return null;
    }

    if (isRangeAnnotation(annotation)) {
      return (
        <RangeAnnotationCurtain annotation={annotation} chartPlotPosition={chartPlotPosition} />
      );
    }

    // Render a vertical line for regular annotation
    const style: CSSProperties = {
      position: 'absolute',
      height: chartPlotHeight,
      left: containerPositionStyle.left,
      top: chartPlotTop,
      border: `0.5px dashed ${getChartThemedColors(theme).annotationVerticalLine}`,
    };
    const tooltipProps = getXAxisTooltipProps({
      annotation,
      formatXForAnnotationTooltip,
    });

    return (
      <Tooltip {...tooltipProps}>
        <div style={style} />
      </Tooltip>
    );
  }, [
    active,
    annotation,
    chartPlotHeight,
    chartPlotPosition,
    chartPlotTop,
    containerPositionStyle.left,
    formatXForAnnotationTooltip,
    theme,
  ]);

  const onMouseEnter = useCallback(() => {
    updateActiveAnnotationId?.(annotation.id);
  }, [annotation.id, updateActiveAnnotationId]);
  const onTooltipClose = useCallback(() => {
    updateActiveAnnotationId?.(null);
  }, [updateActiveAnnotationId]);

  return (
    <>
      {curtain}
      <div
        className={cx(annotationContainer, {
          [dimmed]: interactionDisabled || (activeAnnotationId !== null && !active),
        })}
        style={containerPositionStyle}
        onMouseEnter={onMouseEnter}>
        <AnnotationIconWithTooltip
          annotation={annotation}
          onTooltipClick={onAnnotationTooltipClick}
          onTooltipClose={onTooltipClose}
        />
      </div>
    </>
  );
};

export default React.memo(IndividualAnnotation);
