import type { FunctionComponent } from 'react';
import type { ReactNode } from 'react';
import { Card } from '@rbx/foundation-ui';

interface OverviewCardProps {
  heading: ReactNode;
  subheading: ReactNode;
  children?: ReactNode;
}

/** A card that displays a title, subtitle and child components containing analytics information */
const OverviewCard: FunctionComponent<OverviewCardProps> = ({ heading, subheading, children }) => {
  return (
    <Card
      variant='Emphasis'
      density='Comfortable'
      className='height-full max-width-[576px] [min-height:144px] justify-between'
      title={heading}
      description={subheading}
      mediaBottom={
        children ? (
          <div className='width-full padding-x-xlarge padding-bottom-xlarge'>{children}</div>
        ) : undefined
      }
    />
  );
};

export default OverviewCard;
