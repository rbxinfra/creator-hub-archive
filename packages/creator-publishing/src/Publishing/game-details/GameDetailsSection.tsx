import React, { type FunctionComponent, type ReactElement, type ReactNode, useId } from 'react';

const GameDetailsSection: FunctionComponent<{
  heading: ReactNode;
  description: ReactNode;
  children: ReactElement;
}> = ({ heading, description, children }) => {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className='flex flex-col gap-large'>
      <div>
        <h2 id={headingId} className='text-title-large content-emphasis margin-none'>
          {heading}
        </h2>
        <p className='text-body-medium content-muted margin-none'>{description}</p>
      </div>
      {children}
    </section>
  );
};

export default GameDetailsSection;
