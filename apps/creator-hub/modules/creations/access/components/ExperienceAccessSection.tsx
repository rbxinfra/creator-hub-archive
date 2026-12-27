import type { FC, ReactElement, ReactNode } from 'react';

type Props = {
  title: string;
  description?: ReactNode;
  children: ReactElement | (ReactElement | false | null)[];
};

const ExperienceAccessSection: FC<Props> = ({ title, description, children }) => (
  <section className='flex flex-col gap-xlarge'>
    <div className='flex flex-col'>
      <h2 className='text-heading-small content-emphasis margin-none'>{title}</h2>
      {description ? <div className='text-body-medium content-default'>{description}</div> : null}
    </div>
    {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- children are typed as elements; the rule doesn't follow element arrays */}
    {children}
  </section>
);

export default ExperienceAccessSection;
