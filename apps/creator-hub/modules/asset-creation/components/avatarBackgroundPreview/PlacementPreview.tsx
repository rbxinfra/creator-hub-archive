import React, { useEffect, useRef } from 'react';
import type { PreviewAvatarImages } from './hooks/usePreviewAvatar';
import type { BrowserWidth, PlacementVariant } from './previewPlacements';
import type { PreparedBackground } from './utils/canvas';
import { getCanvasSize, renderPlacement } from './utils/renderPlacement';

type PlacementPreviewProps = {
  variant: PlacementVariant;
  browserWidth: BrowserWidth;
  background: PreparedBackground;
  avatar: PreviewAvatarImages | null;
  alt: string;
};

const PlacementPreview = ({
  variant,
  browserWidth,
  background,
  avatar,
  alt,
}: PlacementPreviewProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { width, height } = getCanvasSize(variant, browserWidth);
  const isCircular = variant.frame.kind === 'aspectRatio' && variant.frame.isCircular === true;
  const displayWidthPx =
    variant.frame.kind === 'aspectRatio' ? variant.frame.displayWidthPx : undefined;
  // Portrait frames are only as tall as the panel is wide.
  const portraitWidthPct =
    variant.frame.kind === 'aspectRatio' && variant.frame.width < variant.frame.height
      ? (variant.frame.width / variant.frame.height) * 100
      : undefined;
  const isFullWidth = displayWidthPx === undefined && portraitWidthPct === undefined;
  let sizeStyle: React.CSSProperties = { maxWidth: isCircular ? '60%' : undefined };
  if (displayWidthPx !== undefined) {
    sizeStyle = { width: displayWidthPx, maxWidth: '100%' };
  } else if (portraitWidthPct !== undefined) {
    sizeStyle = { width: `${portraitWidthPct}%` };
  }

  useEffect(() => {
    const context = canvasRef.current?.getContext('2d');
    if (!context) {
      return;
    }
    renderPlacement(context, { variant, browserWidth, background, avatar });
  }, [variant, browserWidth, background, avatar, width, height]);

  return (
    <div className='flex justify-center width-full'>
      <canvas
        ref={canvasRef}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the preview is drawn on a canvas, so it can't be an <img>
        role='img'
        aria-label={alt}
        width={width}
        height={height}
        className={[
          'block',
          isFullWidth && 'width-full',
          isCircular ? 'radius-circle' : 'radius-medium',
        ]
          .filter(Boolean)
          .join(' ')}
        style={{ aspectRatio: `${width} / ${height}`, ...sizeStyle }}
      />
    </div>
  );
};

export default PlacementPreview;
