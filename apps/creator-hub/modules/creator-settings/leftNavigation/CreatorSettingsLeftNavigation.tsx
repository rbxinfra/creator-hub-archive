import React from 'react';
import { withTranslation } from '@rbx/intl';
import { Grid } from '@rbx/ui';
import CreatorNotificationsSettingsProvider from '../hooks/CreatorNotificationsSettingsContext';
import CreatorSettingsLeftNavigationMenu, {
  creatorSettingsNavigationNamespaces,
} from './CreatorSettingsLeftNavigationMenu';

export const CreatorSettingsLeftNavigation = () => {
  return (
    <Grid item container direction='column'>
      <CreatorSettingsLeftNavigationMenu />
    </Grid>
  );
};

// Unsubscribe also renders this navigation outside the shared settings shell.
function StandaloneCreatorSettingsLeftNavigation() {
  return (
    <CreatorNotificationsSettingsProvider>
      <CreatorSettingsLeftNavigation />
    </CreatorNotificationsSettingsProvider>
  );
}

export default withTranslation(
  StandaloneCreatorSettingsLeftNavigation,
  creatorSettingsNavigationNamespaces,
);
