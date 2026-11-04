import React from 'react';
import { useFlag } from '@rbx/flags';
import { isUnifiedMatchesEnabled } from '@generated/flags/contentLicensing';
import { PageLoading } from '@modules/miscellaneous/components';
import { PageNotFound } from '@modules/miscellaneous/error';
import UnifiedMatchesContainer from './UnifiedMatchesContainer';

const UnifiedMatchesPageContent = () => {
  const { ready, value: isEnabled } = useFlag(isUnifiedMatchesEnabled);

  if (!ready) {
    return <PageLoading />;
  }

  if (!isEnabled) {
    return <PageNotFound />;
  }

  return <UnifiedMatchesContainer />;
};

export default UnifiedMatchesPageContent;
