import { type FunctionComponent, useCallback, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  Button,
  ProgressCircle,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import LoadError from '@modules/miscellaneous/error/LoadError';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { FinanceOverviewRoute, WalletRfiSubmittedHref } from '../consts/robloxWalletRoutes';
import { useInitializeKycRfiEmbedding } from '../hooks/useCreatorWalletsApi';
import {
  useCloseWalletRfi,
  useOpenWalletRfis,
  WalletRfiKinds,
  type WalletRfiKind,
} from '../hooks/useWalletRfi';
import { useWalletTelemetry } from '../hooks/useWalletTelemetry';
import { logWalletRfiSubmitted, logWalletRfiViewed } from '../utils/walletTelemetry';
import { WithAirwallexDisclosure } from './AirwallexDisclosure';
import AirwallexOnboardingEmbed from './AirwallexOnboardingEmbed';

const EmbedModes = { onboarding: 'kycRfi', transaction: 'transactionRfi' } as const;
const TelemetryTypes = {
  onboarding: 'rfi_center_onboarding',
  transaction: 'rfi_center_transaction',
} as const;

const isWalletRfiKind = (value: string): value is WalletRfiKind =>
  (WalletRfiKinds as readonly string[]).includes(value);

interface WalletRfiFormProps {
  kind: WalletRfiKind;
}

/** The embedded Airwallex form for one kind of request. */
const WalletRfiForm: FunctionComponent<WalletRfiFormProps> = ({ kind }) => {
  const router = useRouter();
  const track = useWalletTelemetry();
  const closeRfi = useCloseWalletRfi();
  // One code covers every RFI type. The endpoint only accepts wallets still in onboarding's
  // `RequestedForInformation`, so this waits on a backend change for wallets that have finished it.
  const { mutateAsync: initializeKycRfiEmbedding } = useInitializeKycRfiEmbedding();

  const initializeEmbedding = useCallback(
    (codeChallenge: string) => initializeKycRfiEmbedding({ codeChallenge }),
    [initializeKycRfiEmbedding],
  );
  // Leaves after the embedded form reports a submission or a cancel, so it can't be a link.
  const leaveSubmitted = useCallback(() => {
    track(logWalletRfiSubmitted, { rfiType: TelemetryTypes[kind] });
    // Clearing the request first would re-render this page with the next form or the empty state.
    router
      .push(WalletRfiSubmittedHref)
      .then(() => closeRfi(kind))
      .catch(() => undefined);
  }, [closeRfi, router, track, kind]);
  const leave = useCallback(() => {
    router.push(FinanceOverviewRoute).catch(() => undefined);
  }, [router]);
  // Airwallex has no open request of this kind, so the status was out of date.
  const close = useCallback(() => closeRfi(kind), [closeRfi, kind]);

  const hasLoggedViewRef = useRef(false);
  useEffect(() => {
    if (!hasLoggedViewRef.current) {
      hasLoggedViewRef.current = true;
      track(logWalletRfiViewed, { rfiType: TelemetryTypes[kind] });
    }
  }, [track, kind]);

  return (
    <AirwallexOnboardingEmbed
      id={`wallet-rfi-center-${kind}`}
      mode={EmbedModes[kind]}
      initializeEmbedding={initializeEmbedding}
      onSuccess={leaveSubmitted}
      onCancel={leave}
      onNoActionRequired={close}
    />
  );
};

/** Shown when the creator has no request left to answer. */
const WalletRfiCenterEmpty: FunctionComponent = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  return (
    <div className='flex width-full justify-center'>
      <div className='flex width-full max-width-[536px] flex-col items-center gap-small padding-top-[160px]'>
        <span className='text-heading-small content-emphasis text-align-x-center'>
          {tPendingTranslation(
            "You're all caught up",
            'Heading on the wallet RFI Center when there is no request to answer.',
            translationKey('Heading.RfiCenterEmpty', TranslationNamespace.Wallet),
          )}
        </span>
        <span className='text-body-medium content-default text-align-x-center'>
          {tPendingTranslation(
            "We don't need any more information from you right now.",
            'Message on the wallet RFI Center when there is no request to answer.',
            translationKey('Description.RfiCenterEmpty', TranslationNamespace.Wallet),
          )}
        </span>
        <Button asChild variant='Standard' size='Large' className='margin-top-large'>
          <Link
            href={FinanceOverviewRoute}
            className='flex items-center justify-center [text-decoration:none]'>
            {tPendingTranslation(
              'Back to overview',
              'Button on the wallet RFI Center that returns to the finance overview.',
              translationKey('Action.BackToFinanceOverview', TranslationNamespace.Wallet),
            )}
          </Link>
        </Button>
      </div>
    </div>
  );
};

const WalletRfiCenter: FunctionComponent = () => {
  const { ready, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { openKinds, isLoading, isLoadingError, refetch } = useOpenWalletRfis();
  const [selectedKind, setSelectedKind] = useState<WalletRfiKind | null>(null);
  const headingId = useId();

  const activeKind = selectedKind && openKinds.includes(selectedKind) ? selectedKind : openKinds[0];

  const selectTab = useCallback((value: string) => {
    if (isWalletRfiKind(value)) {
      setSelectedKind(value);
    }
  }, []);

  if (!ready || isLoading) {
    return (
      <div className='flex min-height-[60vh] width-full items-center justify-center'>
        <ProgressCircle
          ariaLabel={tPendingTranslation(
            'Loading your requests',
            'Accessible label while the wallet RFI Center loads.',
            translationKey('Label.RfiCenterLoading', TranslationNamespace.Wallet),
          )}
          size='Large'
          variant='Indeterminate'
        />
      </div>
    );
  }
  if (isLoadingError) {
    return <LoadError onReload={refetch} />;
  }
  if (!activeKind) {
    return <WalletRfiCenterEmpty />;
  }

  const tabLabels: Record<WalletRfiKind, string> = {
    onboarding: tPendingTranslation(
      'Account verification',
      'Tab on the wallet RFI Center for a request to verify the wallet account holder.',
      translationKey('Label.RfiCenterOnboardingTab', TranslationNamespace.Wallet),
    ),
    transaction: tPendingTranslation(
      'Transactions',
      'Tab on the wallet RFI Center for a request about wallet transactions.',
      translationKey('Label.RfiCenterTransactionTab', TranslationNamespace.Wallet),
    ),
  };
  const hasTabs = openKinds.length > 1;

  return (
    <div className='flex width-full flex-col gap-large'>
      <span className='text-body-large content-default'>
        {tPendingTranslation(
          'We need a little more information to keep your wallet in good standing. Your answers are sent securely to our payments partner.',
          'Introduction at the top of the wallet RFI Center, above the embedded request form.',
          translationKey('Description.RfiCenterIntro', TranslationNamespace.Wallet),
        )}
      </span>
      {/* The form keeps the same parent whether or not there are tabs, so a refetch that changes the
          number of open requests doesn't remount it and lose what the creator has entered. */}
      <Tabs value={activeKind} onValueChange={selectTab} variant='Inlined' fitBehavior='Fit'>
        {hasTabs ? (
          <TabsList>
            {openKinds.map((kind) => (
              <TabsTrigger key={kind} value={kind}>
                {tabLabels[kind]}
              </TabsTrigger>
            ))}
          </TabsList>
        ) : (
          <h2 id={headingId} className='text-heading-small content-emphasis margin-none'>
            {tabLabels[activeKind]}
          </h2>
        )}
        <TabsContent
          value={activeKind}
          className='padding-top-large'
          aria-labelledby={hasTabs ? undefined : headingId}>
          {/* Each kind of request needs its own Airwallex element, so switching tabs remounts the form. */}
          <WalletRfiForm key={activeKind} kind={activeKind} />
        </TabsContent>
      </Tabs>
    </div>
  );
};

const WalletRfiCenterPage: FunctionComponent = () => (
  <WithAirwallexDisclosure>
    <WalletRfiCenter />
  </WithAirwallexDisclosure>
);

export default withTranslation(WalletRfiCenterPage, [TranslationNamespace.Wallet]);
