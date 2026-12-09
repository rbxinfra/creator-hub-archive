/**
 * BeneficiaryForm — renders Airwallex's embedded `beneficiaryForm` element
 * so a creator can enter payout bank details.
 *
 * Generates a PKCE verifier and challenge, exchanges the challenge for a
 * scoped session through `InitializeBeneficiaryEmbedding`, then `init()`s
 * the SDK with the returned client id and auth code.
 *
 * Creating yields the beneficiary id returned by Airwallex's browser-hosted
 * SDK. The current form values are retained for the caller's display metadata.
 * Nothing here writes to Creator Wallets; the caller must send the untrusted id
 * to the backend, which validates it against the wallet's provider account.
 * @see https://www.airwallex.com/docs/payouts/beneficiaries/embedded-beneficiary-component
 */

import { forwardRef, useEffect, useImperativeHandle, useReducer, useRef } from 'react';
import type { Payouts } from '@airwallex/components-sdk';
import { ProgressCircle } from '@rbx/foundation-ui';
import { useInitializeBeneficiaryEmbedding } from '../hooks';
import type { WalletTarget } from '../types';
import { getBeneficiaryFormAppearance } from './beneficiaryFormAppearance';
import { generatePKCE } from './pkce';

/**
 * Reserved by both the wrapper and the element itself, so the spinner
 * overlay does not jump when the iframe reports its own height on mount.
 */
const BENEFICIARY_FORM_MIN_HEIGHT = 520;

const ENABLED_ELEMENTS = ['payouts'] as const;

/**
 * Creator payouts launch US-only, so the bank country and account currency
 * dropdowns are restricted to the single supported value.
 *
 * SWIFT and paper check payouts are not offered. The hosted form (as of SPA
 * v0.217.1) ignores a `transfer_methods` blacklist; when the field is disabled
 * it instead keeps only the default transfer method's options, so `LOCAL` is
 * pinned with `disabled` plus `BENEFICIARY_FORM_DEFAULT_VALUES`. The blacklist
 * stays for when Airwallex honours it. Paper check is a `LOCAL` clearing
 * system, which the form does filter by blacklist.
 *
 * Standard ACH is hidden on purpose so US payouts go through Next Day ACH.
 * The blacklist matches exact values (SPA v0.219.0), so `NEXT_DAY_ACH` stays.
 * @see https://www.airwallex.com/docs/js/payouts/beneficiary-form-element/#createElement.beneficiaryForm.parameters.options.customizations.fields
 */
const BENEFICIARY_FORM_FIELDS = {
  transfer_methods: { disabled: true, blacklist: ['SWIFT'] },
  'beneficiary.bank_details.bank_country_code': { whitelist: ['US'] },
  'beneficiary.bank_details.account_currency': { whitelist: ['USD'] },
  'beneficiary.bank_details.local_clearing_system': { blacklist: ['PAPER_CHECK', 'ACH'] },
} satisfies Payouts.BeneficiaryFormCustomizationsFields;
const BENEFICIARY_FORM_DEFAULT_VALUES = {
  transfer_methods: ['LOCAL'],
} satisfies Payouts.BeneficiaryFormDefaultValues;
const RECOVERABLE_SCHEMA_ERROR_CODE = 'SCHEMA_NOT_FOUND';
const VALIDATION_ERROR_CODE = 'VALIDATION_FAILED';
const EMPTY_BENEFICIARY_FORM_VALUES = { beneficiary: {} } satisfies Payouts.BeneficiaryFormValue;

const getBeneficiaryFormErrorCode = (error: unknown): unknown =>
  typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;

const isRecoverableBeneficiaryFormError = (error: unknown): boolean =>
  getBeneficiaryFormErrorCode(error) === RECOVERABLE_SCHEMA_ERROR_CODE;

const isInlineBeneficiaryFormError = (error: unknown): boolean => {
  const code = getBeneficiaryFormErrorCode(error);
  return code === RECOVERABLE_SCHEMA_ERROR_CODE || code === VALIDATION_ERROR_CODE;
};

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
 * Whether the element is mounted and can accept a create.
 *
 * Callers must gate their create control on this rather than on `'valid'`.
 * Airwallex asks hosts to enable the action once the element is `ready`:
 * `create()` runs the form's validation and renders its own field errors, so
 * a control that waits for `'valid'` may never become pressable.
 * @see https://www.airwallex.com/docs/payouts/beneficiaries/embedded-beneficiary-component
 */
export const canSubmitBeneficiaryForm = (status: BeneficiaryFormStatus): boolean =>
  status === 'ready' || status === 'valid';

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
      return canSubmitBeneficiaryForm(status) ? 'submitting' : status;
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

/**
 * Outcome of `submit()`.
 *
 * `invalid` is an ordinary result, not an error: `create()` validates every
 * field and the element renders its own inline messages, so the caller should
 * leave the user on the form. `ignored` means nothing was created — the
 * element was busy or has since been replaced.
 */
export type BeneficiaryFormSubmitResult =
  | ({ outcome: 'submitted' } & BeneficiaryFormSubmission)
  | { outcome: 'invalid' }
  | { outcome: 'ignored' }
  | { outcome: 'failed' };

export interface BeneficiaryFormHandle {
  submit: () => Promise<BeneficiaryFormSubmitResult>;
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
    const formValuesRef = useRef<Payouts.BeneficiaryFormValue | null>(null);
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
          if (!element || !canSubmitBeneficiaryForm(statusRef.current) || submissionRef.current) {
            return { outcome: 'ignored' };
          }

          const lifecycle = lifecycleRef.current;
          const submission = { element, lifecycle };
          submissionRef.current = submission;
          dispatch({ type: 'submitStarted' });

          try {
            const response = await element.create();
            if (lifecycleRef.current !== lifecycle || elementRef.current !== element) {
              return { outcome: 'ignored' };
            }

            const { errors, values: createValues } = response;
            if (errors) {
              if (!isInlineBeneficiaryFormError(errors)) {
                dispatch({ type: 'runtimeError' });
                return { outcome: 'failed' };
              }
              dispatch({ type: 'submitSettled', isValid: false });
              return { outcome: 'invalid' };
            }

            /*
              The integration guide documents `beneficiaryId`, while the
              payouts runtime loaded by components-sdk currently snake-cases
              the value before forwarding it across the iframe boundary.
            */
            const beneficiaryId = createValues.beneficiaryId ?? createValues.beneficiary_id;
            if (typeof beneficiaryId !== 'string' || beneficiaryId.trim() === '') {
              dispatch({ type: 'runtimeError' });
              return { outcome: 'failed' };
            }

            const formValues = formValuesRef.current ?? EMPTY_BENEFICIARY_FORM_VALUES;
            dispatch({ type: 'submitSettled', isValid: true });
            return { outcome: 'submitted', values: formValues, beneficiaryId };
          } catch {
            if (lifecycleRef.current === lifecycle && elementRef.current === element) {
              dispatch({ type: 'runtimeError' });
            }
            return { outcome: 'failed' };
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
      formValuesRef.current = null;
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
          const { clientId, authCode, loginAs } = await initializeBeneficiaryEmbedding({
            codeChallenge,
          });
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
            loginAs,
            enabledElements: [...ENABLED_ELEMENTS],
            env: environment,
            locale,
          });
          if (!isCurrentLifecycle()) {
            return;
          }

          const element = await createElement('beneficiaryForm', {
            appearance: getBeneficiaryFormAppearance(container),
            defaultValues: BENEFICIARY_FORM_DEFAULT_VALUES,
            customizations: {
              fields: BENEFICIARY_FORM_FIELDS,
              minHeight: BENEFICIARY_FORM_MIN_HEIGHT,
              ui: {
                hideFeeConfig: true,
              },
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
          element.on('change', ({ values }) => {
            if (!isCurrentLifecycle()) {
              return;
            }
            formValuesRef.current = values;
          });
          element.on('error', (error: unknown) => {
            /*
              Airwallex emits SCHEMA_NOT_FOUND for unsupported field
              combinations while keeping the element usable and rendering its
              own warning. Treating that event as fatal would hide the warning
              and make the mounted element appear to have crashed.
            */
            if (!isCurrentLifecycle() || isRecoverableBeneficiaryFormError(error)) {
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
        formValuesRef.current = null;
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
        style={{
          minHeight: BENEFICIARY_FORM_MIN_HEIGHT,
          backgroundColor: 'var(--color-surface-0)',
        }}>
        {/*
          Dark mode uses Airwallex's public appearance API
          (`mode` + `variables` from getBeneficiaryFormAppearance).

          Foundation's dark theme also sets `color-scheme: dark` on <html>,
          which inherits into the element's iframe. Airwallex's hosted document
          does not declare a scheme, so the mismatch makes the browser paint
          that canvas opaque white behind correctly dark-themed fields. Reset
          the scheme on our mount container so the iframe stays transparent,
          and paint the Foundation surface we seed as `colorBackground` on
          this wrapper instead: it keeps the page's scheme, whereas on the
          reset container `light-dark()` would resolve to the light surface.
          @see https://www.airwallex.com/docs/js/payouts/beneficiary-form-element/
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
