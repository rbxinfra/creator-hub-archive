import type { FunctionComponent } from 'react';
import React from 'react';
import { Dropdown, Menu, MenuItem } from '@rbx/foundation-ui';
import type { UseTranslationResult } from '@rbx/intl';
import type { Asset } from '@modules/miscellaneous/common';

export type TranslateReturnType = UseTranslationResult['translate'];

export interface AssetSelectionInputs {
  selectionValue: string;
  label: string;
  listOfInputs: Asset[];
  translateFunction: TranslateReturnType;
  handleChange: (value: string) => void;
}

const AssetSelection: FunctionComponent<React.PropsWithChildren<AssetSelectionInputs>> = ({
  selectionValue,
  label,
  listOfInputs,
  translateFunction,
  handleChange,
}) => {
  return (
    <Dropdown
      size='Large'
      className='[width:320px] max-width-full'
      label={label}
      ariaLabel={label}
      placeholder={label}
      value={selectionValue}
      onValueChange={handleChange}>
      <Menu>
        {listOfInputs.map((type) => (
          <MenuItem key={type} value={type} title={translateFunction(type)} />
        ))}
      </Menu>
    </Dropdown>
  );
};

export default AssetSelection;
