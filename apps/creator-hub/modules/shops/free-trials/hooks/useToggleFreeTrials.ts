import { useCallback } from 'react';
import { useTranslation } from '@rbx/intl';
import {
  openRequestErrorDialog,
  openPartialFailuresDialog,
} from '@modules/monetization-shared/error-dialogs';
import { pluralize } from '@modules/monetization-shared/pluralize';
import { toast } from '@modules/monetization-shared/snackbar/actions';
import type { BulkActionHandler } from '@modules/monetization-shared/table-selection/hooks';
import { useBatchUpdateGamePasses } from '@modules/passes/queries/useBatchUpdateGamePasses';
import { useShopFreeTrialsNewBadge } from '../../hooks/useShopFreeTrialsNewBadge';
import { withDisableFreeTrialsWarningDialog } from '../dialogs/DisableFreeTrialsWarningDialog';

type BulkAction = Parameters<BulkActionHandler>[0];

/**
 * Enables or disables free trials for a set of passes, confirming before disabling and
 * reporting the outcome with a toast or error dialog.
 */
export function useToggleFreeTrials({ universeId }: { universeId: number }) {
  const { translate } = useTranslation();
  const { dismiss: dismissFreeTrialsNewBadge } = useShopFreeTrialsNewBadge(universeId);

  const { mutate: batchUpdateFreeTrial, isPending } = useBatchUpdateGamePasses(
    { universeId },
    {
      onPartialFailure: (errors, { passIds }) => {
        if (passIds.length > 1) {
          openPartialFailuresDialog({ count: errors.length });
        } else {
          openRequestErrorDialog();
        }
      },
      onError: () => openRequestErrorDialog(),
    },
  );

  const toggleFreeTrials = useCallback(
    (action: BulkAction, passIds: number[], onSuccess?: () => void) => {
      dismissFreeTrialsNewBadge();
      const updateFreeTrials = () =>
        batchUpdateFreeTrial(
          { passIds, enabled: action === 'enabling', property: 'isTrialEnabled' },
          {
            onSuccess: ({ errors }) => {
              onSuccess?.();

              const successCount = passIds.length - (errors?.length ?? 0);
              if (successCount > 0) {
                const message = pluralize(
                  successCount,
                  translate('Message.SuccessfullyUpdatedSingleGamePass'),
                  translate('Message.SuccessfullyUpdatedMultipleGamePasses', {
                    count: successCount.toString(),
                  }),
                );
                toast({ title: message });
              }
            },
          },
        );

      if (action === 'disabling') {
        void withDisableFreeTrialsWarningDialog({
          universeId,
          count: passIds.length,
          onConfirm: updateFreeTrials,
        });
        return;
      }

      updateFreeTrials();
    },
    [batchUpdateFreeTrial, dismissFreeTrialsNewBadge, translate, universeId],
  );

  return { toggleFreeTrials, isPending };
}
