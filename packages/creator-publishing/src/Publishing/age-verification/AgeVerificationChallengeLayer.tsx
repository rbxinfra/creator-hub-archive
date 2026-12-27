import React, { type CSSProperties, type FunctionComponent, useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@rbx/foundation-ui';

// The id `@rbx/clients-core` gives the 2SV challenge iframe it adds to document.body.
const CHALLENGE_FRAME_ID = 'challenge-frame';

// The content only creates a layer above the verification dialog. The adopted iframe is fixed to
// the viewport and draws the challenge itself.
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

type TAgeVerificationChallengeLayerProps = {
  title: string;
};

/**
 * Starting verification can return a 2SV challenge, which `@rbx/clients-core` shows in an iframe
 * on document.body. The verification dialog is modal, so everything outside it ignores pointer
 * events and can't keep focus. Moving the iframe into a later, non-modal layer makes it usable.
 */
const AgeVerificationChallengeLayer: FunctionComponent<TAgeVerificationChallengeLayerProps> = ({
  title,
}) => {
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    const updateIsActive = () => setIsActive(isChallengeFrameMounted());
    updateIsActive();
    // Subtree, because the middleware removes the iframe from wherever it was adopted into.
    const observer = new MutationObserver(updateIsActive);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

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

export default AgeVerificationChallengeLayer;
