import React, { useState } from 'react';
import { Popover } from '@mui/material';
import { useTranslation } from '@rbx/intl';
import {
  Button,
  Chip,
  ExpandMoreIcon,
  FormControlLabel,
  Radio,
  RadioGroup,
  RobuxIcon,
  TextField,
} from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

export interface CollectiblePriceRange {
  min?: number;
  max?: number;
}

export const normalizeCollectiblePriceInput = (input: string): number | undefined => {
  if (!input.trim()) {
    return undefined;
  }
  const value = Number(input);
  if (!Number.isFinite(value)) {
    return undefined;
  }
  return Math.floor(Math.max(0, value));
};

const normalizeCollectiblePriceRange = (
  minInput: string,
  maxInput: string,
): CollectiblePriceRange => {
  let min = normalizeCollectiblePriceInput(minInput);
  let max = normalizeCollectiblePriceInput(maxInput);
  if (min !== undefined && max !== undefined && min > max) {
    [min, max] = [max, min];
  }
  return { min, max };
};

interface CollectiblePriceFilterChipProps {
  value: CollectiblePriceRange;
  onChange: (value: CollectiblePriceRange) => void;
}

const renderPrice = (price: number, suffix?: string) => (
  <span className='inline-flex items-center gap-xxsmall'>
    <RobuxIcon fontSize='small' />
    <span>{`${price}${suffix ?? ''}`}</span>
  </span>
);

const CollectiblePriceFilterChip = ({ value, onChange }: CollectiblePriceFilterChipProps) => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const [anchorEl, setAnchorEl] = useState<HTMLElement>();
  const [useCustomRange, setUseCustomRange] = useState(false);
  const [draftMin, setDraftMin] = useState('');
  const [draftMax, setDraftMax] = useState('');

  const anyPriceLabel = tPendingTranslation(
    'Any Price',
    'Option to include Avatar Marketplace items with any price',
    translationKey('Label.AnyPrice', TranslationNamespace.AgreementsManager),
  );
  const priceLabel = tPendingTranslation(
    'Price',
    'Filter label for an Avatar Marketplace item price in Robux',
    translationKey('Label.Price', TranslationNamespace.AgreementsManager),
  );
  const minimumLabel = tPendingTranslation(
    'Min',
    'Minimum Avatar Marketplace item price',
    translationKey('Label.MinimumPrice', TranslationNamespace.AgreementsManager),
  );
  const maximumLabel = tPendingTranslation(
    'Max',
    'Maximum Avatar Marketplace item price',
    translationKey('Label.MaximumPrice', TranslationNamespace.AgreementsManager),
  );
  const applyLabel = tPendingTranslation(
    'Apply',
    'Label used for Action buttons',
    translationKey('Action.Apply', TranslationNamespace.AgreementsManager),
  );

  const hasRange = value.min !== undefined || value.max !== undefined;
  let selectedLabel: string = anyPriceLabel;
  let selectedPrice: React.ReactNode = anyPriceLabel;
  if (value.min !== undefined && value.max !== undefined) {
    selectedLabel = `${value.min} - ${value.max}`;
    selectedPrice = (
      <>
        {renderPrice(value.min)}
        <span>-</span>
        {renderPrice(value.max)}
      </>
    );
  } else if (value.min !== undefined) {
    selectedLabel = `${value.min}+`;
    selectedPrice = renderPrice(value.min, '+');
  } else if (value.max !== undefined) {
    selectedLabel = `≤ ${value.max}`;
    selectedPrice = (
      <>
        <span>≤</span>
        {renderPrice(value.max)}
      </>
    );
  }

  const handleOpen = (event: React.MouseEvent<HTMLDivElement>) => {
    setDraftMin(value.min?.toString() ?? '');
    setDraftMax(value.max?.toString() ?? '');
    setUseCustomRange(hasRange);
    setAnchorEl(event.currentTarget);
  };

  const handleApply = () => {
    onChange(useCustomRange ? normalizeCollectiblePriceRange(draftMin, draftMax) : {});
    setAnchorEl(undefined);
  };

  return (
    <>
      <Chip
        label={
          <span className='flex items-center gap-xxsmall'>
            <span>{`${priceLabel}:`}</span>
            <span className='[display:contents]'>{selectedPrice}</span>
            <ExpandMoreIcon />
          </span>
        }
        aria-label={`${priceLabel}: ${selectedLabel}`}
        onClick={handleOpen}
        variant='filled'
        color='secondary'
      />
      <Popover
        anchorEl={anchorEl}
        open={anchorEl !== undefined}
        onClose={() => setAnchorEl(undefined)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}>
        <form
          className='flex flex-col gap-medium padding-medium [min-width:320px]'
          onSubmit={(event) => {
            event.preventDefault();
            handleApply();
          }}>
          <RadioGroup
            value={useCustomRange ? 'custom' : 'any'}
            onChange={(event) => setUseCustomRange(event.target.value === 'custom')}>
            <FormControlLabel
              value='any'
              control={<Radio color='secondary' aria-label={anyPriceLabel} />}
              label={anyPriceLabel}
              className='width-full margin-none'
            />
            <div className='flex items-center gap-small'>
              <Radio
                checked={useCustomRange}
                onChange={() => setUseCustomRange(true)}
                color='secondary'
                value='custom'
                aria-label={`${minimumLabel} - ${maximumLabel}`}
              />
              <TextField
                id='collectible-price-minimum'
                label={minimumLabel}
                value={draftMin}
                inputProps={{ inputMode: 'decimal' }}
                onFocus={() => setUseCustomRange(true)}
                onChange={(event) => {
                  setUseCustomRange(true);
                  setDraftMin(event.target.value);
                }}
                fullWidth
              />
              <TextField
                id='collectible-price-maximum'
                label={maximumLabel}
                value={draftMax}
                inputProps={{ inputMode: 'decimal' }}
                onFocus={() => setUseCustomRange(true)}
                onChange={(event) => {
                  setUseCustomRange(true);
                  setDraftMax(event.target.value);
                }}
                fullWidth
              />
            </div>
          </RadioGroup>
          <Button variant='contained' color='primary' className='width-full' type='submit'>
            {applyLabel}
          </Button>
        </form>
      </Popover>
    </>
  );
};

export default CollectiblePriceFilterChip;
