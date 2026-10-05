import type { FC, ReactNode } from 'react';

type Props = {
  title: string;
  description?: ReactNode;
  children: ReactNode;
};

const ExperienceAccessSection: FC<Props> = ({ title, description, children }) => (
  <section className='flex flex-col gap-xlarge'>
    <div className='flex flex-col'>
      <h2 className='text-heading-small content-emphasis margin-none'>{title}</h2>
      {description ? <div className='text-body-medium content-default'>{description}</div> : null}
    </div>
    {children}
  </section>
);

export default ExperienceAccessSection;
