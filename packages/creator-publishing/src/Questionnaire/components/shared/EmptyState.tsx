import type { FunctionComponent, PropsWithChildren, ReactNode } from 'react';
import React from 'react';
import ratingsDark from '@rbx/foundation-images/pictograms/ratings_dark.svg';
import ratingsLight from '@rbx/foundation-images/pictograms/ratings_light.svg';
import { Flex } from './Flex';
import ThemedImage from './ThemedImage';

export type EmptyStateProps = PropsWithChildren<{
  title: string;
  description?: ReactNode;
}>;

const EmptyState: FunctionComponent<EmptyStateProps> = ({ children, title, description }) => (
  <Flex
    className='padding-top-xxlarge'
    flexDirection='column'
    justifyContent='center'
    alignItems='center'
    gap={4}>
    <ThemedImage
      lightSrc={ratingsLight}
      darkSrc={ratingsDark}
      alt='' // Image is purely decorative and not necessary for screen readers to describe
      width={320}
      height={180}
    />
    <span className='flex flex-col gap-large'>
      <span className='flex flex-col gap-small'>
        <h2 className='text-heading-small content-emphasis margin-none text-align-x-center'>
          <span>{title}</span>
        </h2>
        {description && (
          <span className='text-body-medium content-default text-align-x-center'>
            {description}
          </span>
        )}
      </span>
      <span className='width-fit self-center'>{children}</span>
    </span>
  </Flex>
);

export default EmptyState;
