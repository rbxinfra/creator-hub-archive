import type { FC } from 'react';
import { useCallback, useState } from 'react';
import {
  AgeVerificationDialog,
  AgeVerificationPollingStopReason,
  getAgeVerificationUrl,
  useAgeVerificationStatus,
} from '@rbx/creator-publishing/AgeVerification';
import { Button } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { EmptyState } from '@modules/miscellaneous/components';

type AgeCheckRequiredScreenProps = {
  universeId: number;
  isOwner: boolean;
  onVerified: () => void;
};

const AgeCheckRequiredScreen: FC<AgeCheckRequiredScreenProps> = ({
  universeId,
  isOwner,
  onVerified,
}) => {
  const { translateWithNamespace } = useTranslation();
  const ageVerification = useAgeVerificationStatus(universeId);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const openDialog = useCallback(() => setIsDialogOpen(true), []);

  const handleContinue = useCallback(() => {
    window.open(getAgeVerificationUrl(), '_blank', 'noopener,noreferrer');
    ageVerification.startPolling({
      onStopped: (reason) => {
        if (reason === AgeVerificationPollingStopReason.Verified) {
          setIsDialogOpen(false);
          onVerified();
        }
      },
    });
  }, [ageVerification, onVerified]);

  const handleBack = useCallback(() => {
    ageVerification.stopPolling();
    setIsDialogOpen(false);
  }, [ageVerification]);

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open) {
        ageVerification.stopPolling();
      }
      setIsDialogOpen(open);
    },
    [ageVerification],
  );

  return (
    <>
      <EmptyState
        title={translateWithNamespace('CreatorDashboard.Creations', 'Heading.AgeCheckRequired')}
        description={translateWithNamespace(
          'CreatorDashboard.Creations',
          'Description.AgeCheckRequired',
        )}
        illustration='noPermissions'>
        {isOwner && (
          <Button as='button' variant='Emphasis' size='Medium' onClick={openDialog}>
            {translateWithNamespace('CreatorDashboard.Controls', 'Action.Verify')}
          </Button>
        )}
      </EmptyState>
      <AgeVerificationDialog
        open={isDialogOpen}
        onOpenChange={handleOpenChange}
        onBack={handleBack}
        onContinue={handleContinue}
        isLoading={ageVerification.isPolling}
        isInvitingEarlyTesters
        isWwwFallback
      />
    </>
  );
};

export default AgeCheckRequiredScreen;
