/**
 * BeneficiaryForm — renders Airwallex's embedded `beneficiaryForm` element
 * so a creator can enter payout bank details.
 *
 * Generates a PKCE verifier and challenge, exchanges the challenge for a
 * scoped session through `InitializeBeneficiaryEmbedding`, then `init()`s
 * the SDK with the returned client id and auth code.
 *
 * Submitting yields the validated values and requires the canonical
 * provider-minted beneficiary id the caller needs to persist them.
 * Nothing here writes to Creator Wallets; that is the caller's job.
 * @see https://www.airwallex.com/docs/payouts/beneficiaries/embedded-beneficiary-component
 */

import { forwardRef, useEffect, useImperativeHandle, useReducer, useRef } from 'react';
import type { Payouts } from '@airwallex/components-sdk';
import { ProgressCircle } from '@rbx/foundation-ui';
import { useInitializeBeneficiaryEmbedding } from '../hooks';
import type { WalletTarget } from '../types';
import { getBeneficiaryFormAppearance } from './beneficiaryFormAppearance';
import { extractSubmittedBeneficiaryId } from './extractSubmittedBeneficiaryId';
import { generatePKCE } from './pkce';

/**
 * Reserved by both the wrapper and the element itself, so the spinner
 * overlay does not jump when the iframe reports its own height on mount.
 */
const BENEFICIARY_FORM_MIN_HEIGHT = 520;

const ENABLED_ELEMENTS = ['payouts'] as const;

/** Which Airwallex tenancy to talk to. Hosts must choose explicitly. */
export type AirwallexEnvironment = 'demo' | 'prod';

/** Locales the embedded element ships translated copy for. */
export type AirwallexLocale = 'en' | 'fr' | 'zh';

/**
 * Lifecycle of the embedded element, as a single value rather than a set of
 * independent booleans — `ready` and `failed` are mutually exclusive, and
 * only one of them can be true at a time.
 *
 * `initializing` doubles as the first-mount flag: it is the only state that
 * hides the iframe. Airwallex re-emits `formState` with `loading: true`
 * whenever the *form schema* reloads (after a country or clearing-system
 * change), which must not blank out an element the user is already editing.
 */
export type BeneficiaryFormStatus = 'initializing' | 'ready' | 'valid' | 'submitting' | 'failed';

/**
 * Actions are named for the writer that raises them — the mount effect, the
 * SDK's own events, or `submit()` — so the precedence between those three
 * writers lives in the reducer instead of being re-derived at each call
 * site.
 */
type BeneficiaryFormAction =
  | { type: 'mountStarted' }
  | { type: 'mounted' }
  | { type: 'mountFailed' }
  | { type: 'sdkFormState'; isValid: boolean }
  | { type: 'submitStarted' }
  | { type: 'submitSettled'; isValid: boolean }
  | { type: 'runtimeError' };

const beneficiaryFormReducer = (
  status: BeneficiaryFormStatus,
  action: BeneficiaryFormAction,
): BeneficiaryFormStatus => {
  switch (action.type) {
    case 'mountStarted':
      return 'initializing';
    case 'mounted':
      return status === 'failed' ? status : 'ready';
    case 'mountFailed':
    case 'runtimeError':
      return 'failed';
    case 'sdkFormState':
      /*
        The SDK keeps emitting validation updates while `submit()` is in
        flight. Those describe the form's own contents, never our
        submission, so they must not knock the element out of `submitting`
        and re-enable the parent's primary button mid-call.
      */
      if (status === 'failed' || status === 'submitting') {
        return status;
      }
      return action.isValid ? 'valid' : 'ready';
    case 'submitStarted':
      return status === 'valid' ? 'submitting' : status;
    case 'submitSettled':
      if (status !== 'submitting') {
        return status;
      }
      return action.isValid ? 'valid' : 'ready';
    default: {
      // Compile-time exhaustiveness: a new action must be handled above.
      const unhandled: never = action;
      return unhandled;
    }
  }
};

export interface BeneficiaryFormSubmission {
  values: Payouts.BeneficiaryFormValue;
  beneficiaryId: string;
}

export interface BeneficiaryFormHandle {
  submit: () => Promise<BeneficiaryFormSubmission | null>;
}

export interface BeneficiaryFormProps {
  /** Which Airwallex tenancy to authenticate against. */
  environment: AirwallexEnvironment;
  /** Suffix for the container's DOM id, so two forms can coexist. */
  id: string;
  errorLabel: string;
  loadingLabel: string;
  /** Locale for the SDK's own field labels. Defaults to `'en'`. */
  locale?: AirwallexLocale;
  onStatusChange: (status: BeneficiaryFormStatus) => void;
  walletTarget?: WalletTarget;
}

export const BeneficiaryForm = forwardRef<BeneficiaryFormHandle, BeneficiaryFormProps>(
  (
    { environment, errorLabel, id, loadingLabel, locale = 'en', onStatusChange, walletTarget },
    ref,
  ) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const elementRef = useRef<Payouts.BeneficiaryFormElement | null>(null);
    const lifecycleRef = useRef(0);
    const onStatusChangeRef = useRef(onStatusChange);
    const submissionRef = useRef<{
      element: Payouts.BeneficiaryFormElement;
      lifecycle: number;
    } | null>(null);
    const [status, dispatch] = useReducer(beneficiaryFormReducer, 'initializing');

    const { mutateAsync: initializeBeneficiaryEmbedding } =
      useInitializeBeneficiaryEmbedding(walletTarget);

    /*
      `submit()` needs the current status, but reading it from the closure
      would rebuild the imperative handle on every validation event — i.e.
      on every keystroke. A ref keeps the handle identity stable.
    */
    const statusRef = useRef(status);

    useEffect(() => {
      onStatusChangeRef.current = onStatusChange;
    }, [onStatusChange]);

    useEffect(() => {
      statusRef.current = status;
      onStatusChangeRef.current(status);
    }, [status]);

    useImperativeHandle(
      ref,
      () => ({
        submit: async () => {
          const element = elementRef.current;
          if (!element || statusRef.current !== 'valid' || submissionRef.current) {
            return null;
          }

          const lifecycle = lifecycleRef.current;
          const submission = { element, lifecycle };
          submissionRef.current = submission;
          dispatch({ type: 'submitStarted' });

          try {
            const response = await element.submit();
            if (lifecycleRef.current !== lifecycle || elementRef.current !== element) {
              return null;
            }

            const { values, errors } = response;
            if (errors) {
              dispatch({ type: 'submitSettled', isValid: false });
              return null;
            }

            const beneficiaryId = extractSubmittedBeneficiaryId(response);
            if (!beneficiaryId) {
              dispatch({ type: 'runtimeError' });
              return null;
            }

            dispatch({ type: 'submitSettled', isValid: true });
            return { values, beneficiaryId };
          } catch {
            if (lifecycleRef.current === lifecycle && elementRef.current === element) {
              dispatch({ type: 'runtimeError' });
            }
            return null;
          } finally {
            if (submissionRef.current === submission) {
              submissionRef.current = null;
            }
          }
        },
      }),
      [],
    );

    useEffect(() => {
      const container = containerRef.current;
      if (!container) {
        return undefined;
      }

      let disposed = false;
      let ownedElement: Payouts.BeneficiaryFormElement | null = null;
      let elementMounted = false;
      const lifecycle = lifecycleRef.current + 1;
      lifecycleRef.current = lifecycle;
      submissionRef.current = null;
      dispatch({ type: 'mountStarted' });

      const isCurrentLifecycle = () => !disposed && lifecycleRef.current === lifecycle;
      const destroyOwnedElement = () => {
        const element = ownedElement;
        if (!element) {
          return;
        }

        if (elementMounted) {
          element.unmount();
          elementMounted = false;
        }
        element.destroy();
        ownedElement = null;
        if (elementRef.current === element) {
          elementRef.current = null;
        }
      };

      const mountBeneficiaryForm = async () => {
        try {
          const { codeVerifier, codeChallenge } = await generatePKCE();
          if (!isCurrentLifecycle()) {
            return;
          }
          const { clientId, authCode } = await initializeBeneficiaryEmbedding({ codeChallenge });
          if (!isCurrentLifecycle()) {
            return;
          }
          const { createElement, init } = await import('@airwallex/components-sdk');
          if (!isCurrentLifecycle()) {
            return;
          }

          await init({
            authCode,
            clientId,
            codeVerifier,
            enabledElements: [...ENABLED_ELEMENTS],
            env: environment,
            locale,
          });
          if (!isCurrentLifecycle()) {
            return;
          }

          const element = await createElement('beneficiaryForm', {
            appearance: getBeneficiaryFormAppearance(container),
            customizations: {
              minHeight: BENEFICIARY_FORM_MIN_HEIGHT,
            },
          });
          ownedElement = element;

          if (!isCurrentLifecycle()) {
            destroyOwnedElement();
            return;
          }

          elementRef.current = element;
          element.on('ready', () => {
            if (!isCurrentLifecycle()) {
              return;
            }
            dispatch({ type: 'mounted' });
          });
          /*
            Only `validation` is read. `loading` reports the form reloading
            its own schema, which is not a submission and not a reason to
            hide an element the user is already editing.
          */
          element.on('formState', ({ validation }) => {
            if (!isCurrentLifecycle()) {
              return;
            }
            dispatch({ type: 'sdkFormState', isValid: validation });
          });
          element.on('error', () => {
            if (!isCurrentLifecycle()) {
              return;
            }
            dispatch({ type: 'runtimeError' });
          });
          element.mount(container);
          elementMounted = true;
        } catch {
          destroyOwnedElement();
          if (isCurrentLifecycle()) {
            dispatch({ type: 'mountFailed' });
          }
        }
      };

      void mountBeneficiaryForm();

      return () => {
        disposed = true;
        lifecycleRef.current += 1;
        destroyOwnedElement();
      };
    }, [environment, initializeBeneficiaryEmbedding, locale]);

    const isMounting = status === 'initializing';
    const hasFailed = status === 'failed';

    /*
      The container stays mounted in every state so the cleanup above keeps
      ownership of `destroy()`. Swapping in a different tree for the error
      case would detach the node the SDK is attached to without the effect
      ever re-running.
    */
    return (
      <div
        className='relative width-full'
        data-testid={`beneficiary-form-wrapper-${id}`}
        style={{ minHeight: BENEFICIARY_FORM_MIN_HEIGHT }}>
        {/*
          Foundation sets color-scheme on <html>, and that value inherits into
          the Airwallex iframe. The hosted document does not declare its own
          scheme, so the browser paints the embed canvas in the iframe's base
          color instead of letting Creator Hub's surface show through.
          Resetting the scheme here keeps that canvas transparent in both modes;
          Airwallex's explicit appearance mode still controls the form colors.
        */}
        <div
          ref={containerRef}
          id={`airwallex-beneficiary-container-${id}`}
          className={`width-full ${isMounting || hasFailed ? 'invisible' : 'visible'}`}
          data-testid={`airwallex-beneficiary-container-${id}`}
          style={{ colorScheme: 'normal' }}
        />
        {isMounting ? (
          <div
            className='absolute pointer-events-none flex items-center justify-center'
            data-testid={`beneficiary-form-loading-${id}`}
            style={{ inset: 0 }}>
            <ProgressCircle ariaLabel={loadingLabel} size='Large' variant='Indeterminate' />
          </div>
        ) : null}
        {hasFailed ? (
          <div
            className='absolute flex items-center justify-center'
            data-testid={`beneficiary-form-error-${id}`}
            style={{ inset: 0 }}>
            <p className='content-default text-body-medium text-align-x-center'>{errorLabel}</p>
          </div>
        ) : null}
      </div>
    );
  },
);

BeneficiaryForm.displayName = 'BeneficiaryForm';
