import { memo, type MouseEvent, useCallback, useMemo } from 'react';
import { Checkbox, Grid, TableCell, TableRow, Typography } from '@rbx/ui';
import type { CommerceItemModel } from '@modules/clients/commerce';
import { ThumbnailImage } from './ThumbnailImage';

interface CommerceItemRowProps {
  commerceItem: CommerceItemModel;
  price: string;
  isSelected: boolean;
  showCheckbox: boolean;
  onToggle?: (commerceItemId: string) => void;
  checkBoxClassName: string;
  cellClassName: string;
  thumbnailClassName: string;
}

const stopCheckboxClick = (event: MouseEvent) => event.stopPropagation();

const CommerceItemRowContent = ({
  commerceItem,
  price,
  isSelected,
  showCheckbox,
  onToggle,
  checkBoxClassName,
  cellClassName,
  thumbnailClassName,
}: CommerceItemRowProps) => {
  const handleToggle = useCallback(() => {
    onToggle?.(commerceItem.id);
  }, [commerceItem.id, onToggle]);
  const checkboxInputProps = useMemo(
    () => ({ 'aria-label': commerceItem.merchantItemDisplayName }),
    [commerceItem.merchantItemDisplayName],
  );

  return (
    <TableRow hover selected={isSelected} onClick={onToggle ? handleToggle : undefined}>
      {showCheckbox && (
        <TableCell className={checkBoxClassName}>
          <Checkbox
            checked={isSelected}
            color='secondary'
            onChange={handleToggle}
            onClick={stopCheckboxClick}
            inputProps={checkboxInputProps}
          />
        </TableCell>
      )}
      <TableCell className={cellClassName}>
        <Grid container direction='row' alignItems='center' gap={2} wrap='nowrap'>
          <Grid container className={thumbnailClassName} flexShrink={0}>
            <ThumbnailImage
              imageAssetId={commerceItem.defaultImageAssetId}
              imageUrl={commerceItem.defaultImageSourceUrl ?? ''}
              alt={commerceItem.merchantItemDisplayName}
            />
          </Grid>
          <Typography noWrap>{commerceItem.merchantItemDisplayName}</Typography>
        </Grid>
      </TableCell>
      <TableCell align='right'>
        <Typography>{price}</Typography>
      </TableCell>
    </TableRow>
  );
};

/**
 * Row of the commerce items table.
 *
 * Stable props let a selection change re-render only the affected row.
 */
const CommerceItemRow = memo(CommerceItemRowContent);

export default CommerceItemRow;
