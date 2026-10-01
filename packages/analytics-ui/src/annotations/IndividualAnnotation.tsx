import type { CSSProperties, FC } from 'react';
import React, { useCallback, useMemo } from 'react';
import { getChartThemedColors } from '../color';
import { useActivatedAnnotation } from '../context/ActivatedAnnotationContext';
import type { ChartPlotPosition } from '../highchart-options/annotationsOptions';
import useChartTheme from '../theme/useChartTheme';
import type {
  AnnotationTooltipClickHandler,
  AnnotationWithPosition,
  FormatXForAnnotationTooltip,
} from '../types/Annotation';
import AnnotationIconWithTooltip from './AnnotationIconWithTooltip';
import AnnotationXAxisLabel from './AnnotationXAxisLabel';
import getViewPositionLeft from './getViewPositionLeft';
import { dimmedAnnotationOpacity } from './opacity';
import RangeAnnotationCurtain, { isRangeAnnotation } from './RangeAnnotationCurtain';
import { annotationZIndex } from './z-index';

const AnnotationContainerClassName = 'flex absolute transition-opacity duration-200';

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
  const theme = useChartTheme();
  const { activeAnnotationId, interactionDisabled, updateActiveAnnotationId } =
    useActivatedAnnotation();
  const active = annotation.id === activeAnnotationId;
  const dimmed = interactionDisabled || (activeAnnotationId !== null && !active);

  const {
    left: chartPlotLeft,
    top: chartPlotTop,
    width: chartPlotWidth,
    height: chartPlotHeight,
  } = chartPlotPosition;

  const annotationLeft =
    chartPlotLeft +
    getViewPositionLeft({ annotationPosition: annotation, upperBound: chartPlotWidth });

  const containerPositionStyle: CSSProperties = useMemo(
    () => ({
      left: annotationLeft,
      top: chartPlotTop,
      transform: 'translateX(-50%)',
      pointerEvents: interactionDisabled ? 'none' : undefined,
      zIndex: annotationZIndex,
      opacity: dimmed ? dimmedAnnotationOpacity : undefined,
    }),
    [annotationLeft, chartPlotTop, dimmed, interactionDisabled],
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
      left: annotationLeft,
      top: chartPlotTop,
      border: `0.5px dashed ${getChartThemedColors(theme).annotationVerticalLine}`,
    };

    return (
      <>
        <div style={style} />
        <AnnotationXAxisLabel
          annotation={annotation}
          formatXForAnnotationTooltip={formatXForAnnotationTooltip}
          guideLineLeft={annotationLeft}
          guideLineBottom={chartPlotTop + chartPlotHeight}
        />
      </>
    );
  }, [
    active,
    annotation,
    chartPlotHeight,
    chartPlotPosition,
    annotationLeft,
    chartPlotTop,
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
        className={AnnotationContainerClassName}
        style={containerPositionStyle}
        onMouseEnter={onMouseEnter}>
        <AnnotationIconWithTooltip
          annotation={annotation}
          active={active}
          onActivate={updateActiveAnnotationId}
          onTooltipClick={onAnnotationTooltipClick}
          onTooltipClose={onTooltipClose}
        />
      </div>
    </>
  );
};

export default React.memo(IndividualAnnotation);
