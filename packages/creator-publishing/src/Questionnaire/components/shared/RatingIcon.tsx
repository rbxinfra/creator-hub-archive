import type { FunctionComponent } from 'react';
import React from 'react';

/** A rating authority's age rating icon, as shown in the ratings tables and cards. */
const RatingIcon: FunctionComponent<{ src: string; alt: string }> = ({ src, alt }) => (
  <img src={src} alt={alt} className='height-[32px] width-[32px] radius-small shrink-0' />
);

export default RatingIcon;
