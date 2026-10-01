import type { CSSProperties, FC } from 'react';
import React, { useMemo } from 'react';
import { clsx } from '@rbx/foundation-ui';
import type { AnnotationWithPosition, FormatXForAnnotationTooltip } from '../types/Annotation';
import { AnnotationTooltipSurfaceClassName } from './annotationTooltipSurface';
import { activeAnnotationZIndex } from './z-index';

// The label sits flush under its guide line, like the Highcharts x-axis tooltip it mirrors.
const GuideLineGapPx = 1;

type AnnotationXAxisLabelProps = {
  annotation: AnnotationWithPosition;
  formatXForAnnotationTooltip?: FormatXForAnnotationTooltip;
  /** Horizontal position of the guide line, in px from the chart container's left edge. */
  guideLineLeft: number;
  /** Bottom of the guide line, in px from the chart container's top edge. */
  guideLineBottom: number;
};

/**
 * The formatted x value of an active annotation, hung under the bottom of its guide line.
 * It never repositions itself to stay in view, so it lines up with the Highcharts x-axis tooltip.
 */
const AnnotationXAxisLabel: FC<AnnotationXAxisLabelProps> = ({
  annotation,
  formatXForAnnotationTooltip,
  guideLineLeft,
  guideLineBottom,
}) => {
  const label = formatXForAnnotationTooltip?.(annotation.start, annotation.id);
  const style: CSSProperties = useMemo(
    () => ({
      left: guideLineLeft,
      top: guideLineBottom + GuideLineGapPx,
      zIndex: activeAnnotationZIndex,
    }),
    [guideLineBottom, guideLineLeft],
  );

  if (!label) {
    return null;
  }

  return (
    <div
      className={clsx(
        'absolute [transform:translateX(-50%)] pointer-events-none text-no-wrap padding-y-xsmall padding-x-small radius-small text-body-small [font-size:11px]',
        AnnotationTooltipSurfaceClassName,
      )}
      style={style}>
      {label}
    </div>
  );
};

export default AnnotationXAxisLabel;
