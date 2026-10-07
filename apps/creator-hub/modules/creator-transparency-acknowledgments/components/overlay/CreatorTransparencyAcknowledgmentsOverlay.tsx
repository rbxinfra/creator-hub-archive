import { useCallback, useMemo } from 'react';
import { useThemeMode } from '@rbx/settings';
import { UIThemeProvider } from '@rbx/ui';
import { useAuthentication } from '@modules/authentication/providers';
import type { CreatorAcknowledgment } from '@modules/clients/creatorTransparency';
import useCreatorAcknowledgments from '../../hooks/useCreatorAcknowledgments';
import { useOverlayAcknowledgmentsLocalStorage } from '../../hooks/useCreatorAcknowledgmentsLocalStorage';
import SelectEvictionOverlayDialog from './SelectEvictionOverlayDialog';

type CreatorTransparencyAcknowledgmentsOverlayProps = {
  isSuppressed?: boolean;
};

const CreatorTransparencyAcknowledgmentsOverlay = ({
  isSuppressed = false,
}: CreatorTransparencyAcknowledgmentsOverlayProps) => {
  const { themeMode } = useThemeMode();
  const { status } = useAuthentication();
  const isAuthenticated = status === 'success';
  const { data, isLoading, error } = useCreatorAcknowledgments(isAuthenticated);
  const { dismissAcks, filterAcks } = useOverlayAcknowledgmentsLocalStorage();
  const filteredAcks = useMemo(() => filterAcks(data?.items ?? []), [data?.items, filterAcks]);
  const currentAcknowledgment = useMemo(
    () =>
      filteredAcks.find((acknowledgment) => {
        const values = acknowledgment.values;
        if (!values) {
          return false;
        }
        switch (values.type) {
          case 'SelectGracePeriod':
            return true;
          default:
            values.type satisfies never;
            return false;
        }
      }),
    [filteredAcks],
  );
  const handleDismiss = useCallback(
    (acknowledgment: CreatorAcknowledgment) => {
      dismissAcks([acknowledgment]);
    },
    [dismissAcks],
  );

  const values = currentAcknowledgment?.values;
  if (isSuppressed || !isAuthenticated || isLoading || error || !currentAcknowledgment || !values) {
    return null;
  }

  switch (values.type) {
    case 'SelectGracePeriod':
      return (
        <UIThemeProvider theme={themeMode}>
          <SelectEvictionOverlayDialog
            acknowledgment={currentAcknowledgment}
            values={values}
            onDismiss={handleDismiss}
          />
        </UIThemeProvider>
      );
    default:
      values.type satisfies never;
      return null;
  }
};

export default CreatorTransparencyAcknowledgmentsOverlay;
