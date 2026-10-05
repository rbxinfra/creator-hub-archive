import type { ComponentProps, FC } from 'react';
import { useFlag } from '@rbx/flags';
import { isUpdatedPublishingFlowEnabled as isUpdatedPublishingFlowEnabledFlag } from '@generated/flags/creatorPlatform';
import ExperienceAccessFormV1 from './ExperienceAccessFormV1';
import ExperienceAccessFormV2 from './ExperienceAccessFormV2';

type Props = ComponentProps<typeof ExperienceAccessFormV2>;

const ExperienceAccessForm: FC<Props> = (props) => {
  const { ready, value: isUpdatedPublishingFlowEnabled } = useFlag(
    isUpdatedPublishingFlowEnabledFlag,
  );

  if (ready && isUpdatedPublishingFlowEnabled) {
    return <ExperienceAccessFormV2 {...props} />;
  }

  const {
    recommendationsSection: _recommendationsSection,
    canManage: _canManage,
    ...legacyProps
  } = props;
  return <ExperienceAccessFormV1 {...legacyProps} />;
};

export default ExperienceAccessForm;
