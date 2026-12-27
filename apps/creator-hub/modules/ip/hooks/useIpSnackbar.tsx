import React, { useCallback, type HTMLAttributes, type ReactNode } from 'react';
import { useTranslation } from '@rbx/intl';
import type { TSnackbarProps } from '@rbx/ui';
import { Alert, useSnackbar } from '@rbx/ui';
import { toastDurationTime } from '@modules/miscellaneous/common';

const defaults: TSnackbarProps = {
  anchorOrigin: { vertical: 'top', horizontal: 'center' },
  autoHide: true,
  autoHideDuration: toastDurationTime,
};

// Standard alerts use a translucent fill. @rbx/ui only paints the snackbar's
// opaque background on its default content slot, which is skipped when
// `children` is set, so page content shows through the toast. This surface
// restores that backing. The shadow matches light `elevation.overlay`.
const OPAQUE_SNACKBAR_SURFACE_CLASS =
  'bg-surface-0 radius-medium width-fit clip [box-shadow:0px_6px_20px_0px_rgba(0,0,0,0.08),0px_4px_16px_0px_rgba(0,0,0,0.04)]';

type OpaqueSnackbarSurfaceProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
};

// Snackbar's Grow transition attaches a ref and enter styles to its child.
const OpaqueSnackbarSurface = React.forwardRef<HTMLDivElement, OpaqueSnackbarSurfaceProps>(
  ({ children, className, ...props }, ref) => (
    <div
      {...props}
      ref={ref}
      className={
        className ? `${OPAQUE_SNACKBAR_SURFACE_CLASS} ${className}` : OPAQUE_SNACKBAR_SURFACE_CLASS
      }>
      {children}
    </div>
  ),
);
OpaqueSnackbarSurface.displayName = 'OpaqueSnackbarSurface';

const NEUTRAL_SNACKBAR_CLASS =
  '[background-color:#fff] [color:#1b1b1f] radius-medium padding-y-medium padding-x-large text-body-medium text-align-x-center [box-shadow:0px_6px_16px_rgba(0,0,0,0.24)]';

/**
 * Shows a bottom-center confirmation toast. Pass an already-translated message.
 */
export const useNeutralIpSnackbar = () => {
  const { enqueue } = useSnackbar();

  return useCallback(
    (message: string) => {
      enqueue({
        ...defaults,
        anchorOrigin: { vertical: 'bottom', horizontal: 'center' },
        children: (
          <div role='alert' className={NEUTRAL_SNACKBAR_CLASS}>
            {message}
          </div>
        ),
      });
    },
    [enqueue],
  );
};

/**
 * Convenience hook for working with snackbars in the agreements manager
 */
const useIpSnackbar = () => {
  const { enqueue } = useSnackbar();
  const { translate } = useTranslation();

  const enqueueErrorSnackbar = useCallback(
    (errorKey = 'Error.LoadingData') => {
      enqueue({
        children: (
          <OpaqueSnackbarSurface>
            <Alert severity='error'>{translate(errorKey)}</Alert>
          </OpaqueSnackbarSurface>
        ),
        ...defaults,
      });
    },
    [enqueue, translate],
  );

  const enqueueSuccessSnackbar = useCallback(
    (successKey: string, vars?: Record<string, string>, translatedMessage?: string) => {
      enqueue({
        children: (
          <OpaqueSnackbarSurface>
            <Alert severity='success'>{translatedMessage ?? translate(successKey, vars)}</Alert>
          </OpaqueSnackbarSurface>
        ),
        ...defaults,
      });
    },
    [enqueue, translate],
  );

  const enqueueWithDefaults: typeof enqueue = useCallback(
    (props) => {
      if (!props || props.children == null) {
        enqueue({ ...defaults, ...props });
        return;
      }

      const { children, ...rest } = props;
      enqueue({
        ...defaults,
        ...rest,
        children: <OpaqueSnackbarSurface>{children}</OpaqueSnackbarSurface>,
      });
    },
    [enqueue],
  );

  return {
    /**
     * Shows a error snackbar. The default message is `Error.LoadingData` which is
     * suitable for general API errors. You can also pass in a custom key for a
     * different error message.
     */
    enqueueErrorSnackbar,
    /** Shows a success snackbar with the provided translation key or translated override */
    enqueueSuccessSnackbar,
    /**
     * Convenience method that provides default snackbar behavior. Useful for
     * custom alerts/content.
     */
    enqueueWithDefaults,
  };
};

export default useIpSnackbar;
