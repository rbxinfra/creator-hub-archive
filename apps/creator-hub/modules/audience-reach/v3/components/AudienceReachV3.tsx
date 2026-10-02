import type { FC } from 'react';
import { withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useAudienceReachV3Copy from '../hooks/useAudienceReachV3Copy';
import type { TAudienceReachV3Props } from '../types/audienceReachV3';
import { AudienceReachChecklist } from './AudienceReachChecklist';

const AudienceReachV3: FC<TAudienceReachV3Props> = (props) => {
  const copy = useAudienceReachV3Copy(props);

  return (
    <div className='flex flex-col gap-xxlarge width-full'>
      <AudienceReachChecklist
        heading={copy.checklistHeading}
        description={copy.checklistDescription}
        requirements={copy.requirements}
      />
    </div>
  );
};

export { AudienceReachV3 };
export default withTranslation(AudienceReachV3, [TranslationNamespace.AudienceReach]);
