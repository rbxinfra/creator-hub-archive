import type { FunctionComponent } from 'react';
import React from 'react';
import { Grid as UIGrid, CircularProgress, makeStyles } from '@rbx/ui';

// Copied from creator-hub `@modules/miscellaneous/components/PageLoading` to keep the questionnaire
// package self-contained.
const usePageLoadingStyles = makeStyles()({
  root: {
    flexGrow: 1,
    width: '100%',
    height: '100%',
    minHeight: 200,
  },
});

const PageLoading: FunctionComponent<React.PropsWithChildren> = () => {
  const {
    classes: { root },
  } = usePageLoadingStyles();

  return (
    <UIGrid classes={{ root }} container justifyContent='center' alignItems='center'>
      <CircularProgress />
    </UIGrid>
  );
};

export default PageLoading;
