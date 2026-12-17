import { useEffect, useRef, useState } from 'react';
import type { Kyc, KycRfi, Payouts } from '@airwallex/components-sdk';
import {
  generatePKCE,
  getBeneficiaryFormAppearance,
  type AirwallexLocale,
} from '@rbx/creator-wallets/beneficiary';
import type { InitializeKycEmbeddingResponse } from '@rbx/creator-wallets/core';
import { Button, Icon, ProgressCircle } from '@rbx/foundation-ui';
import { useLocalization } from '@rbx/intl';
import { useDisclosureFitHeight } from '../hooks/useDisclosureFitHeight';
import { useOnboardingAttemptTelemetry } from '../hooks/useOnboardingTelemetry';
import { useWalletTranslation } from '../hooks/useWalletTranslation';
import type { TranslationDescriptor } from '../types/walletTranslation';
import {
  logWalletError,
  logWalletKycEmbedCancelled,
  logWalletKycEmbedLoaded,
  logWalletKycEmbedNoActionRequired,
  type WalletErrorStage,
} from '../utils/walletTelemetry';

type EmbedMode = 'kyc' | 'kycRfi' | 'transactionRfi';
type InitializeEmbedding = (codeChallenge: string) => Promise<InitializeKycEmbeddingResponse>;

interface AirwallexOnboardingEmbedProps {
  id: string;
  mode: EmbedMode;
  initializeEmbedding: InitializeEmbedding;
  onSuccess: () => void;
  onCancel: () => void;
  onNoActionRequired?: () => void;
}

interface MountedElement {
  destroy: () => void;
  mount: (container: HTMLElement) => void;
  unmount: () => void;
}

const getAirwallexLocale = (locale: string | null | undefined): AirwallexLocale => {
  if (locale?.startsWith('fr')) {
    return 'fr';
  }
  if (locale?.startsWith('zh')) {
    return 'zh';
  }
  return 'en';
};

const Copy: Record<string, TranslationDescriptor> = {
  Loading: {
    source: 'Loading identity verification',
    key: 'Label.KycLoading',
    description: 'Accessible label while the identity verification form loads.',
  },
  RfiLoading: {
    source: 'Loading additional verification',
    key: 'Label.RfiFormLoading',
    description: 'Accessible label while the additional verification form loads.',
  },
  KycFormLoading: {
    source: 'Loading application form',
    key: 'Label.KycApplicationFormLoading',
    description: 'Text below the spinner while the identity verification form loads.',
  },
  ErrorTitle: {
    source: 'Something went wrong',
    key: 'Heading.EmbeddingError',
    description: 'Heading shown when an embedded wallet verification form fails to load.',
  },
  KycErrorBody: {
    source: "We couldn't load identity verification. Please try again later.",
    key: 'Description.KycEmbeddingError',
    description: 'Guidance shown when embedded identity verification fails to load.',
  },
  RfiErrorBody: {
    source: "We couldn't load additional verification. Please try again later.",
    key: 'Description.RfiEmbeddingError',
    description: 'Guidance shown when embedded additional verification fails to load.',
  },
  Cancel: {
    source: 'Cancel',
    key: 'Action.CancelWalletSetup',
    description: 'Button that leaves Roblox Wallet setup and returns to the wallet landing page.',
  },
};

const MediumBreakpointWidth = 945;
const NarrowBreakpointWidth = 661;
// Includes the Airwallex disclosure stacked on the site footer, which wraps at narrower widths.
const WideFooterHeight = 156;
const MediumFooterHeight = 204;
const NarrowFooterHeight = 300;
const HeaderHeight = 96;
const MarginsHeight = 16;
// Below about 370px the KYC widget's ID verification dialog can't show the whole QR code with its
// expiry text. Matches the container's `min-height-[380px]`.
const KycMinHeight = 380;
// The hosted KYC page can report `ready` before it has painted its themed first frame, so
// revealing it immediately flashes the default light page in dark mode.
const KycRevealDelayMs = 250;
const KycRevealTransition = 'opacity 150ms ease-in';

const getAboveContentHeight = (windowWidth: number) => {
  let footerHeight = WideFooterHeight;
  if (windowWidth < NarrowBreakpointWidth) {
    footerHeight = NarrowFooterHeight;
  } else if (windowWidth < MediumBreakpointWidth) {
    footerHeight = MediumFooterHeight;
  }
  return HeaderHeight + MarginsHeight + footerHeight;
};

const getContainerHeight = (windowWidth: number) =>
  `calc(100vh - ${getAboveContentHeight(windowWidth)}px)`;

/**
 * Once the screen is too short to fit the KYC minimum above the footer (or, on phones, above the
 * disclosure), the embed grows by that shortfall, up to the fold. This leaves taller screens as they
 * were and keeps the height continuous across resizes, while short screens, such as the Roblox app's
 * webview on a landscape tablet, give the ID verification dialog all the room under the header.
 */
const getKycContainerHeight = (
  footerFitHeight: number,
  aboveFold: number,
  cssFallback: string | number,
) => {
  if (footerFitHeight >= KycMinHeight) {
    return cssFallback;
  }
  const grownHeight = Math.max(
    footerFitHeight,
    Math.min(aboveFold, 2 * KycMinHeight - footerFitHeight),
  );
  // Browsers with dynamic toolbars size 100vh taller than innerHeight, so the threshold above can
  // trip while the 100vh fallback is still the taller of the two; growing must never shrink it.
  return typeof cssFallback === 'number'
    ? Math.max(cssFallback, grownHeight)
    : `max(${cssFallback}, ${grownHeight}px)`;
};

const AirwallexOnboardingEmbed = ({
  id,
  mode,
  initializeEmbedding,
  onSuccess,
  onCancel,
  onNoActionRequired,
}: AirwallexOnboardingEmbedProps) => {
  const { ready, translateDescriptor } = useWalletTranslation();
  const { locale } = useLocalization();
  const airwallexLocale = getAirwallexLocale(locale);
  const containerRef = useRef<HTMLDivElement>(null);
  const lifecycleRef = useRef(0);
  const onSuccessRef = useRef(onSuccess);
  const onCancelRef = useRef(onCancel);
  const onNoActionRequiredRef = useRef(onNoActionRequired);
  const trackAttempt = useOnboardingAttemptTelemetry();
  const trackAttemptRef = useRef(trackAttempt);
  const [windowWidth, setWindowWidth] = useState(() =>
    typeof window === 'undefined' ? MediumBreakpointWidth + 1 : window.innerWidth,
  );
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  // The site footer stacks to about 300px on phones, so there it starts below the fold and only the
  // disclosure stays under the embed. Swiping on the disclosure still scrolls the page to the footer.
  const isNarrow = windowWidth < NarrowBreakpointWidth;
  const fitHeights = useDisclosureFitHeight(
    containerRef,
    ready && state !== 'error' && (isNarrow || mode === 'kyc'),
  );
  let containerHeight: string | number = getContainerHeight(windowWidth);
  if (fitHeights && isNarrow) {
    containerHeight = fitHeights.aboveDisclosure;
  }
  if (fitHeights && mode === 'kyc') {
    containerHeight = getKycContainerHeight(
      isNarrow
        ? fitHeights.aboveDisclosure
        : window.innerHeight - getAboveContentHeight(windowWidth),
      fitHeights.aboveFold,
      containerHeight,
    );
  }

  useEffect(() => {
    const updateWindowWidth = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', updateWindowWidth);
    return () => window.removeEventListener('resize', updateWindowWidth);
  }, []);

  useEffect(() => {
    onSuccessRef.current = onSuccess;
    onCancelRef.current = onCancel;
    onNoActionRequiredRef.current = onNoActionRequired;
    trackAttemptRef.current = trackAttempt;
  }, [onCancel, onNoActionRequired, onSuccess, trackAttempt]);

  useEffect(() => {
    const container = containerRef.current;
    if (!ready || !container) {
      return undefined;
    }

    const lifecycle = lifecycleRef.current + 1;
    lifecycleRef.current = lifecycle;
    let disposed = false;
    let mounted = false;
    let element: MountedElement | null = null;
    let revealTimer: ReturnType<typeof setTimeout> | undefined;
    const startedAt = Date.now();
    const telemetryMode = mode === 'kyc' ? 'kyc' : 'rfi';
    let isInitializing = false;
    let hasLoaded = false;
    const isCurrent = () => !disposed && lifecycleRef.current === lifecycle;
    const reportLoaded = () => {
      if (!hasLoaded) {
        hasLoaded = true;
        trackAttemptRef.current(logWalletKycEmbedLoaded, {
          mode: telemetryMode,
          loadMs: Date.now() - startedAt,
        });
      }
    };
    const reportCancelled = () =>
      trackAttemptRef.current(logWalletKycEmbedCancelled, { mode: telemetryMode });
    // An RFI widget that fails after it loaded failed on submit.
    const reportError = () => {
      let stage: WalletErrorStage = 'kyc_embed';
      if (mode !== 'kyc') {
        stage = hasLoaded ? 'rfi_submit' : 'rfi_embed';
      }
      trackAttemptRef.current(logWalletError, { stage });
    };
    const destroyElement = () => {
      if (!element) {
        return;
      }
      if (mounted) {
        element.unmount();
        mounted = false;
      }
      element.destroy();
      element = null;
    };

    const mount = async () => {
      try {
        const { codeVerifier, codeChallenge } = await generatePKCE();
        if (!isCurrent()) {
          return;
        }
        isInitializing = true;
        const { clientId, authCode, loginAs } = await initializeEmbedding(codeChallenge);
        isInitializing = false;
        if (!isCurrent()) {
          return;
        }
        const { createElement, init } = await import('@airwallex/components-sdk');
        if (!isCurrent()) {
          return;
        }
        await init({
          authCode,
          clientId,
          codeVerifier,
          loginAs,
          enabledElements: mode === 'kyc' ? ['onboarding'] : ['onboarding', 'risk'],
          env: process.env.targetEnvironment === 'production' ? 'prod' : 'demo',
          locale: airwallexLocale,
        });
        if (!isCurrent()) {
          return;
        }

        // The hosted KYC and RFI widgets read `appearance` (same shape as the beneficiary
        // form's), but the SDK typings don't declare it for them yet (as of 1.36.0). It is read
        // once at mount, so a theme switch mid-flow doesn't remount and lose the creator's input.
        const appearance = getBeneficiaryFormAppearance(container);

        if (mode === 'kyc') {
          // The account's registration country is set at creation, so skip Airwallex's
          // country picker. `skipCountrySelection` isn't in the SDK typings yet (as of 1.36.0),
          // but the hosted KYC widget reads it.
          const kycOptions: Kyc.KycElementOptions & {
            appearance?: Payouts.BeneficiaryFormAppearance;
            skipCountrySelection: boolean;
          } = {
            appearance,
            hideHeader: true,
            navLayout: 'none',
            skipCountrySelection: true,
          };
          const kycElement = await createElement('kyc', kycOptions);
          if (!kycElement) {
            throw new Error('Airwallex KYC element was unavailable');
          }
          element = kycElement;
          kycElement.on('ready', (event) => {
            if (!isCurrent()) {
              return;
            }
            if (
              typeof event === 'object' &&
              event !== null &&
              'type' in event &&
              event.type === 'kyc' &&
              'kycStatus' in event &&
              event.kycStatus === 'SUBMITTED'
            ) {
              onSuccessRef.current();
              return;
            }
            reportLoaded();
            clearTimeout(revealTimer);
            revealTimer = setTimeout(() => {
              if (isCurrent()) {
                setState('ready');
              }
            }, KycRevealDelayMs);
          });
          kycElement.on('success', () => {
            if (isCurrent()) {
              onSuccessRef.current();
            }
          });
          kycElement.on('cancel', () => {
            if (isCurrent()) {
              reportCancelled();
              onCancelRef.current();
            }
          });
          kycElement.on('error', () => {
            if (isCurrent()) {
              reportError();
              setState('error');
            }
          });
        } else {
          const rfiOptions: KycRfi.RfiElementOptions & {
            appearance?: Payouts.BeneficiaryFormAppearance;
          } = {
            appearance,
            hideHeader: true,
            hideNav: true,
          };
          // Both RFI elements take the same options and emit the same events.
          const rfiElement =
            mode === 'transactionRfi'
              ? await createElement('transactionRfi', rfiOptions)
              : await createElement('kycRfi', rfiOptions);
          if (!rfiElement) {
            throw new Error('Airwallex RFI element was unavailable');
          }
          element = rfiElement;
          rfiElement.on('ready', () => {
            if (isCurrent()) {
              reportLoaded();
              setState('ready');
            }
          });
          rfiElement.on('success', () => {
            if (isCurrent()) {
              onSuccessRef.current();
            }
          });
          rfiElement.on('cancel', () => {
            if (isCurrent()) {
              reportCancelled();
              onCancelRef.current();
            }
          });
          rfiElement.on('error', (error) => {
            if (!isCurrent()) {
              return;
            }
            if (error.code === 'INVALID_RFI_STATUS') {
              trackAttemptRef.current(logWalletKycEmbedNoActionRequired, { mode: telemetryMode });
              onNoActionRequiredRef.current?.();
              return;
            }
            reportError();
            setState('error');
          });
        }

        if (!isCurrent() || !element) {
          destroyElement();
          return;
        }
        element.mount(container);
        mounted = true;
      } catch {
        destroyElement();
        if (isCurrent()) {
          // KYC initialization failures are reported by the onboarding flow, which knows whether
          // they were unmet prerequisites.
          if (!isInitializing || mode !== 'kyc') {
            reportError();
          }
          setState('error');
        }
      }
    };

    void mount();
    return () => {
      disposed = true;
      lifecycleRef.current += 1;
      clearTimeout(revealTimer);
      destroyElement();
    };
  }, [airwallexLocale, initializeEmbedding, mode, ready]);

  if (!ready) {
    return (
      <ProgressCircle
        ariaLabel={translateDescriptor(mode === 'kyc' ? Copy.Loading : Copy.RfiLoading)}
        size='Large'
        variant='Indeterminate'
      />
    );
  }

  if (state === 'error') {
    return (
      <div className='flex width-full justify-center'>
        <div className='flex width-full max-width-[536px] flex-col items-center padding-top-[var(--size-2400)]'>
          <div className='margin-bottom-large flex width-full flex-col items-center'>
            <Icon
              name='icon-regular-triangle-exclamation'
              className='content-emphasis margin-bottom-large !size-2400'
            />
            <div className='flex width-full flex-col items-center'>
              <span className='text-heading-medium content-emphasis margin-bottom-small text-align-x-center'>
                {translateDescriptor(Copy.ErrorTitle)}
              </span>
              <span className='text-body-large content-default text-align-x-center'>
                {translateDescriptor(mode === 'kyc' ? Copy.KycErrorBody : Copy.RfiErrorBody)}
              </span>
            </div>
          </div>
          <Button variant='Standard' size='Large' className='width-[168px]' onClick={onCancel}>
            {translateDescriptor(Copy.Cancel)}
          </Button>
        </div>
      </div>
    );
  }

  const isLoading = state === 'loading';
  return (
    <div className='relative flex width-full flex-col'>
      {/*
        Foundation sets color-scheme on <html>, and it inherits into the Airwallex iframe, whose
        document declares none, so the browser paints an opaque canvas behind the widget.
        Resetting it keeps the canvas transparent; `appearance` still controls the widget colors.
        The hosted RFI widget does not paint `colorBackground`, so the surface is painted on the
        wrapper instead. It keeps the page's scheme, whereas on the reset container
        `light-dark()` would resolve to the light surface.
        While loading, KYC is hidden with opacity rather than visibility: browsers throttle
        rendering of visibility-hidden cross-origin iframes, so they paint late on reveal.
        The KYC widget's ID verification dialog scrolls inside the iframe.
      */}
      <div className='bg-surface-0 margin-x-[-32px] width-[calc(100%+64px)]'>
        <div
          ref={containerRef}
          id={`airwallex-container-${id}`}
          className={`${mode === 'kyc' ? 'min-height-[380px]' : 'min-height-[300px]'} width-full`}
          style={{
            colorScheme: 'normal',
            height: containerHeight,
            ...(mode === 'kyc' && {
              opacity: isLoading ? 0 : 1,
              pointerEvents: isLoading ? 'none' : 'auto',
              transition: KycRevealTransition,
            }),
          }}
        />
      </div>
      {isLoading && (
        <div className='pointer-events-none absolute inset-[0px] flex flex-col items-center justify-center gap-medium'>
          <ProgressCircle
            ariaLabel={translateDescriptor(mode === 'kyc' ? Copy.Loading : Copy.RfiLoading)}
            size='Large'
            variant='Indeterminate'
          />
          {mode === 'kyc' && (
            <span className='text-body-medium content-default'>
              {translateDescriptor(Copy.KycFormLoading)}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export default AirwallexOnboardingEmbed;
