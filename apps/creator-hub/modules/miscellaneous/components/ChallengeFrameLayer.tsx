// Hosts the 2SV challenge iframe in a dialog stacked above a modal dialog. Radix only grants pointer
// events and an active focus scope to its topmost layer, so the challenge has to be a layer of its
// own instead of a bare node on document.body that the modal dialog fights with. Render it next to
// a modal dialog, only while that dialog is open, so an unfinished challenge is torn down with it.
import type { CSSProperties, FunctionComponent } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@rbx/foundation-ui';
import useChallengeFrame from '../hooks/useChallengeFrame';

// The challenge iframe covers the viewport on its own, so this layer contributes no visuals. These
// stay inline because the dialog sizes itself through `.foundation-web-dialog-content[data-size]`,
// which outranks any utility class.
const INVISIBLE_CONTENT_STYLE: CSSProperties = {
  background: 'none',
  border: 'none',
  boxShadow: 'none',
  minWidth: 0,
  maxWidth: 'none',
  width: 0,
  height: 0,
  padding: 0,
};

const noop = () => undefined;

export type ChallengeFrameLayerProps = {
  /** Accessible name of the layer; it is visually hidden. */
  title: string;
};

const ChallengeFrameLayer: FunctionComponent<ChallengeFrameLayerProps> = ({ title }) => {
  const { isActive, setHost } = useChallengeFrame();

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

export default ChallengeFrameLayer;
