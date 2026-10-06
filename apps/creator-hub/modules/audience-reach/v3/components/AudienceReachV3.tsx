import type { FC } from 'react';
import useAudienceReachV3Copy from '../hooks/useAudienceReachV3Copy';
import type { TAudienceReachV3Props } from '../types/audienceReachV3';
import { AudienceReachChecklist } from './AudienceReachChecklist';

const AudienceReachV3: FC<TAudienceReachV3Props> = (props) => {
  const copy = useAudienceReachV3Copy(props);

  return (
    <AudienceReachChecklist
      heading={copy.checklistHeading}
      description={copy.checklistDescription}
      requirements={copy.requirements}
      unavailableNote={copy.unavailableNote}
    />
  );
};

export { AudienceReachV3 };
