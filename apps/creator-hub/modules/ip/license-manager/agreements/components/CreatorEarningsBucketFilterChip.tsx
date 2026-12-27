import React, { useState } from 'react';
import { CreatorEarningsBucket } from '@rbx/client-content-licensing-api/v1';
import { useTranslation } from '@rbx/intl';
import { Chip, ExpandMoreIcon, Menu, MenuItem, Typography } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import {
  getCreatorEarningsBucketLabel,
  getCreatorEarningsLabel,
} from '../utils/creatorEarningsBucketPresentation';

const OPTIONS = [
  undefined,
  CreatorEarningsBucket.Small,
  CreatorEarningsBucket.Medium,
  CreatorEarningsBucket.Large,
] as const;

interface CreatorEarningsBucketFilterChipProps {
  value?: CreatorEarningsBucket;
  onChange: (value: CreatorEarningsBucket | undefined) => void;
}

const CreatorEarningsBucketFilterChip = ({
  value,
  onChange,
}: CreatorEarningsBucketFilterChipProps) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const [anchorEl, setAnchorEl] = useState<HTMLElement>();
  const earningsLabel = getCreatorEarningsLabel(tPendingTranslation);
  const allLabel = translate('Label.All');
  const selectedLabel =
    getCreatorEarningsBucketLabel(value, translate, tPendingTranslation) ?? allLabel;

  return (
    <>
      <Chip
        label={
          <span className='flex items-center gap-xxsmall'>
            <span>{`${earningsLabel}: ${selectedLabel}`}</span>
            <ExpandMoreIcon />
          </span>
        }
        onClick={(event) => setAnchorEl(event.currentTarget)}
        variant='filled'
        color='secondary'
      />
      <Menu
        anchorEl={anchorEl}
        open={anchorEl !== undefined}
        onClose={() => setAnchorEl(undefined)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        MenuListProps={{ style: { minWidth: anchorEl?.offsetWidth } }}>
        {OPTIONS.map((option) => {
          const label =
            getCreatorEarningsBucketLabel(option, translate, tPendingTranslation) ?? allLabel;
          return (
            <MenuItem
              key={option ?? 'All'}
              dense
              selected={option === value}
              onClick={() => {
                onChange(option);
                setAnchorEl(undefined);
              }}>
              <Typography>{label}</Typography>
            </MenuItem>
          );
        })}
      </Menu>
    </>
  );
};

export default CreatorEarningsBucketFilterChip;
