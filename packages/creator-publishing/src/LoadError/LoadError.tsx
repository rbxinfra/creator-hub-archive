import type { FunctionComponent } from 'react';
import React from 'react';
import { Translate } from '@rbx/intl';

export type TLoadErrorProps = {
  src: string;
};

const LoadError: FunctionComponent<TLoadErrorProps> = ({ src }) => (
  <div className='flex min-height-[60vh] width-full flex-col items-center justify-center gap-medium padding-large text-align-x-center'>
    <img src={src} width={96} height={96} alt='' />
    <div className='flex flex-col gap-small'>
      <h2 className='margin-none text-heading-small content-emphasis'>
        <Translate namespace='CreatorDashboard.Error' translationKey='Heading.FailedToLoadPage' />
      </h2>
      <span className='text-body-medium content-default'>
        <Translate namespace='CreatorDashboard.Error' translationKey='Message.FailedToLoadPage' />
      </span>
    </div>
  </div>
);

export default LoadError;
