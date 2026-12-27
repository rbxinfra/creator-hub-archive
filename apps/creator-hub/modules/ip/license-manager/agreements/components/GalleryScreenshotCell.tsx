import type { CSSProperties, FunctionComponent } from 'react';
import React, { memo, useCallback, useState } from 'react';
import { Checkbox } from '@rbx/foundation-ui';
import { Skeleton } from '@rbx/ui';

const cellFillClassName = 'absolute [inset:0] width-full height-full';
// GalleryTabContent mounts only the rows near the viewport, and `loading=lazy` on the image defers
// fetching the screenshots of its overscan rows until they near the viewport. Its row-height math
// (CELL_HEIGHT) assumes this 4:3 ratio.
const cellClassName = 'width-full relative clip radius-medium aspect-4-3';
const cellButtonClassName = `${cellFillClassName} cursor-pointer [border:none] [background:transparent] padding-none`;
const checkboxOverlayClassName =
  'absolute [top:8px] [left:8px] [&_[data-slot=checkbox]]:![border-color:white]';
const selectedOverlayClassName = `${cellFillClassName} [background:rgba(0,0,0,0.5)] pointer-events-none`;

const stopPropagation = (event: React.SyntheticEvent) => event.stopPropagation();

interface GalleryScreenshotCellProps {
  /** Stable key of the cell, passed back to the selection and inspector callbacks. */
  cellKey: string;
  /** Positions the cell when the grid keeps it mounted outside its windowed rows. */
  style?: CSSProperties;
  src: string;
  isSelected: boolean;
  inspectLabel: string;
  toggleSelectionLabel: string;
  onInspect: (cellKey: string) => void;
  onToggleSelection: (cellKey: string) => void;
  /** Called when the screenshot fails to load, so the grid can re-resolve an expired URL. */
  onImageError: (cellKey: string) => void;
}

/**
 * One screenshot in the gallery grid: the image, the skeleton shown until it loads, the selected
 * overlay and the hover-revealed selection checkbox.
 *
 * Memoized, with hover and image-loaded state kept local, so hovering a cell or loading a screenshot
 * re-renders that cell alone instead of every cell in the grid.
 */
const GalleryScreenshotCell: FunctionComponent<GalleryScreenshotCellProps> = ({
  cellKey,
  style,
  src,
  isSelected,
  inspectLabel,
  toggleSelectionLabel,
  onInspect,
  onToggleSelection,
  onImageError,
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isImageLoaded, setIsImageLoaded] = useState(false);

  const markImageLoaded = useCallback(() => setIsImageLoaded(true), []);
  const handleImageError = useCallback(() => {
    setIsImageLoaded(true);
    onImageError(cellKey);
  }, [onImageError, cellKey]);
  const handleMouseEnter = useCallback(() => setIsHovered(true), []);
  const handleMouseLeave = useCallback(() => setIsHovered(false), []);
  const handleInspect = useCallback(() => onInspect(cellKey), [onInspect, cellKey]);
  const handleToggleSelection = useCallback(
    () => onToggleSelection(cellKey),
    [onToggleSelection, cellKey],
  );

  const showCheckbox = isSelected || isHovered;

  return (
    <div
      className={cellClassName}
      style={style}
      data-cell-key={cellKey}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}>
      {/* oxlint-disable-next-line react/forbid-elements -- native button moved as-is from GalleryTabContent, where it predates the rule; Foundation migration left to the owner */}
      <button
        type='button'
        aria-label={inspectLabel}
        className={cellButtonClassName}
        onClick={handleInspect}>
        <img
          className='width-full height-full [object-fit:cover]'
          src={src}
          alt=''
          loading='lazy'
          decoding='async'
          onLoad={markImageLoaded}
          onError={handleImageError}
        />
      </button>
      {!isImageLoaded && <Skeleton animate variant='rectangular' className={cellFillClassName} />}
      {isSelected && <div className={selectedOverlayClassName} />}
      {showCheckbox && (
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
        <div className={checkboxOverlayClassName} onClick={stopPropagation}>
          <Checkbox
            size='Medium'
            placement='End'
            aria-label={toggleSelectionLabel}
            isChecked={isSelected}
            onCheckedChange={handleToggleSelection}
          />
        </div>
      )}
    </div>
  );
};

export default memo(GalleryScreenshotCell);
