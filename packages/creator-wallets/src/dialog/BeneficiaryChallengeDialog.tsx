import { type CSSProperties, type FunctionComponent, useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@rbx/foundation-ui';

const CHALLENGE_FRAME_ID = 'challenge-frame';

/*
  The content only exists to create a Radix layer above WalletTransferDialog.
  Airwallex owns the adopted iframe's visible layout.
*/
const INVISIBLE_CONTENT_STYLE: CSSProperties = {
  background: 'none',
  border: 0,
  boxShadow: 'none',
  height: 0,
  maxWidth: 'none',
  minWidth: 0,
  padding: 0,
  width: 0,
};

const isChallengeFrameMounted = (): boolean => document.getElementById(CHALLENGE_FRAME_ID) !== null;

const noop = (): void => undefined;

export type BeneficiaryChallengeDialogProps = {
  title: string;
  /** Called each time the challenge iframe appears. */
  onShown?: () => void;
};

/**
 * Adopts the rbx-clients-core 2SV iframe into a later Radix layer.
 *
 * A Foundation modal disables pointer events outside its active
 * DismissableLayer. rbx-clients-core appends the challenge iframe to
 * document.body, so without adoption it can look visually above the transfer
 * dialog while remaining outside the interactive layer.
 */
export const BeneficiaryChallengeDialog: FunctionComponent<BeneficiaryChallengeDialogProps> = ({
  title,
  onShown,
}) => {
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    const updateIsActive = () => setIsActive(isChallengeFrameMounted());
    updateIsActive();
    const observer = new MutationObserver(updateIsActive);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (isActive) {
      onShown?.();
    }
  }, [isActive, onShown]);

  useEffect(() => {
    const frame = document.getElementById(CHALLENGE_FRAME_ID);
    if (host && frame && frame.parentElement !== host) {
      host.appendChild(frame);
    }
  }, [host, isActive]);

  return (
    <Dialog
      open={isActive}
      onOpenChange={noop}
      size='Small'
      isModal={false}
      hasCloseAffordance={false}>
      <DialogContent style={INVISIBLE_CONTENT_STYLE}>
        <DialogTitle hidden>{title}</DialogTitle>
        <div ref={setHost} />
      </DialogContent>
    </Dialog>
  );
};
