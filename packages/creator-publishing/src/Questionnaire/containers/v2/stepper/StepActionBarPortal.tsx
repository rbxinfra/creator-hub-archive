import type { FunctionComponent, PropsWithChildren } from 'react';
import React from 'react';
import { createPortal } from 'react-dom';

interface StepActionBarPortalProps {
  /** The stepper's footer; nothing renders until it mounts. */
  container?: HTMLElement | null;
}

/** Renders a step's actions into the stepper footer. */
const StepActionBarPortal: FunctionComponent<PropsWithChildren<StepActionBarPortalProps>> = ({
  container,
  children,
}) => (container ? createPortal(<>{children}</>, container) : null);

export default StepActionBarPortal;
