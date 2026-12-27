import type { FunctionComponent } from 'react';
import React from 'react';
import LoadingCard from '../common/LoadingCard';

const LicenseLoadingTile: FunctionComponent = () => (
  <div className='flex flex-col gap-small [width:250px]' data-testid='home-license-loading-tile'>
    <LoadingCard classes={{ root: 'aspect-16-9 width-full' }} />
    <LoadingCard classes={{ root: 'height-500 [width:60%]' }} />
  </div>
);

export default LicenseLoadingTile;
