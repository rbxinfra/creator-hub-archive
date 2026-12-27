import { useState } from 'react';
import {
  Button,
  Checkbox,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
} from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { closeDialog, openDialog } from '@modules/monetization-shared/dialog/actions';
import { pluralize } from '@modules/monetization-shared/pluralize';

type Props = {
  universeId: number;
  /** Number of passes whose free trials are being turned off. */
  count: number;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
};

const localKey = (universeId: number) => `ignoreDisableFreeTrialsWarning.${universeId}` as const;

const setIgnoreDisableFreeTrialsWarning = (universeId: number) =>
  localStorage.setItem(localKey(universeId), 'true');

const getIgnoreDisableFreeTrialsWarning = (universeId: number) =>
  !!localStorage.getItem(localKey(universeId));

function DisableFreeTrialsWarningDialogContent({ universeId, count, onConfirm, onClose }: Props) {
  const { translate, translateWithNamespace } = useTranslation();

  const [dontShowAgain, setDontShowAgain] = useState(false);

  const handleConfirm = async () => {
    if (dontShowAgain) {
      setIgnoreDisableFreeTrialsWarning(universeId);
    }
    // Close this warning first so mutation errors can open their own dialog.
    onClose();
    await onConfirm();
  };

  return (
    <DialogContent className='!min-width-[280px] width-full'>
      <DialogBody className='flex flex-col gap-y-xsmall'>
        <DialogTitle className='text-heading-small margin-y-none padding-bottom-xsmall'>
          {pluralize(
            count,
            translate('Heading.DisableFreeTrialsWarningSingle'),
            translate('Heading.DisableFreeTrialsWarningMultiple', { count: count.toString() }),
          )}
        </DialogTitle>
        <span className='text-body-medium content-default margin-none padding-bottom-medium'>
          {pluralize(
            count,
            translate('Message.DisableFreeTrialsWarningSingle'),
            translate('Message.DisableFreeTrialsWarningMultiple'),
          )}
        </span>
        <Checkbox
          size='Small'
          placement='Start'
          isChecked={dontShowAgain}
          onCheckedChange={(checked) => setDontShowAgain(checked === true)}
          label={translate('Label.DontShowThisMessageAgain')}
          className='[&>label>span]:text-body-small [&>label>span]:padding-none [&>label>span]:margin-y-auto'
        />
      </DialogBody>
      <DialogFooter className='flex flex-col gap-small small:flex-row'>
        <Button
          variant='Alert'
          size='Medium'
          className='fill small:basis-0'
          onClick={handleConfirm}>
          {pluralize(
            count,
            translate('Action.TurnOffFreeTrial'),
            translate('Action.TurnOffFreeTrials'),
          )}
        </Button>
        <Button variant='Standard' size='Medium' className='fill small:basis-0' onClick={onClose}>
          {translateWithNamespace(TranslationNamespace.Controls, 'Action.Cancel')}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

const TranslatedDialogContent = withTranslation(DisableFreeTrialsWarningDialogContent, [
  TranslationNamespace.ProductTrials,
  TranslationNamespace.Controls,
]);

export async function withDisableFreeTrialsWarningDialog(props: Omit<Props, 'onClose'>) {
  if (getIgnoreDisableFreeTrialsWarning(props.universeId)) {
    await props.onConfirm();
    return;
  }

  openDialog({
    content: <TranslatedDialogContent {...props} onClose={closeDialog} />,
  });
}
