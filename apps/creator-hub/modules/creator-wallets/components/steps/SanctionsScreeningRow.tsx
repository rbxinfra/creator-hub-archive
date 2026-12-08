import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { useOnboardingAttemptTelemetry } from '../../hooks/useOnboardingTelemetry';
import type { PersonaScreeningTelemetry } from '../../hooks/usePersonaScreeningTelemetry';
import {
  type SanctionsScreeningFlowPhase,
  useSanctionsScreeningFlow,
} from '../../hooks/useSanctionsScreeningFlow';
import { CreatorWalletSanctionsScreeningStatus } from '../../types/creatorWalletsApi';
import {
  logWalletLegalNameRowDisabled,
  type WalletLegalNameRowBlocker,
} from '../../utils/walletTelemetry';
import ListItemVerify, { type ListItemVerifyStatus } from '../ListItemVerify';

interface SanctionsScreeningRowProps {
  /** Accessible status labels shared with the other rows of the step. */
  statusLabels: Record<ListItemVerifyStatus, string>;
  /**
   * Screening starts only once the creator is 18 or older with a verified email; names the requirements still
   * missing, and the action is disabled while any are.
   */
  blockedBy: WalletLegalNameRowBlocker | undefined;
  /** Owned by the step, so tries keep counting when the row remounts after the step reloads. */
  telemetry: PersonaScreeningTelemetry;
}

type RowState =
  | { kind: 'clear' }
  | { kind: 'verifying' }
  | { kind: 'action'; isContinue: boolean; isLoading: boolean }
  | { kind: 'retry' };

const BusyPhases: ReadonlySet<SanctionsScreeningFlowPhase> = new Set([
  'starting',
  'launching',
  'open',
]);

const getRowState = (
  status: CreatorWalletSanctionsScreeningStatus | undefined,
  phase: SanctionsScreeningFlowPhase,
  isLoading: boolean,
  isError: boolean,
): RowState => {
  if (status === CreatorWalletSanctionsScreeningStatus.Clear) {
    return { kind: 'clear' };
  }
  if (phase === 'submitted' || status === CreatorWalletSanctionsScreeningStatus.InReview) {
    return { kind: 'verifying' };
  }
  if (phase === 'error' || isError) {
    return { kind: 'retry' };
  }
  return {
    kind: 'action',
    isContinue: status === CreatorWalletSanctionsScreeningStatus.ActionRequired,
    // A screening that is still starting, for example after a reload, is in progress even while the flow is idle.
    isLoading:
      isLoading ||
      BusyPhases.has(phase) ||
      status === CreatorWalletSanctionsScreeningStatus.Starting,
  };
};

/**
 * The legal name row of Roblox Wallet setup, backed by Persona sanctions screening. The creator enters their legal
 * name in Persona; the row is complete once Financial Platform reports the screening as clear.
 */
const SanctionsScreeningRow = ({
  statusLabels,
  blockedBy,
  telemetry,
}: SanctionsScreeningRowProps) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const trackAttempt = useOnboardingAttemptTelemetry();
  const isActionDisabled = blockedBy !== undefined;
  const flow = useSanctionsScreeningFlow({ entryPoint: 'basic_information', telemetry });
  const copy = useMemo(
    () => ({
      title: tPendingTranslation(
        'Legal name',
        'Title of the legal name row during Roblox Wallet setup.',
        translationKey('Label.WalletLegalName', TranslationNamespace.Wallet),
      ),
      description: tPendingTranslation(
        "Make sure your name matches the name documented on your government ID. We'll verify your name as part of the setup process later.",
        'Explains how the legal name is used during Roblox Wallet setup.',
        translationKey('Description.WalletLegalName', TranslationNamespace.Wallet),
      ),
      add: tPendingTranslation(
        'Add',
        'Button that adds a missing account detail during Roblox Wallet setup.',
        translationKey('Action.AddBasicInformation', TranslationNamespace.Wallet),
      ),
      continue: tPendingTranslation(
        'Continue',
        'Button that resumes entering the legal name during Roblox Wallet setup.',
        translationKey('Action.ContinueLegalName', TranslationNamespace.Wallet),
      ),
      tryAgain: tPendingTranslation(
        'Try again',
        'Button that retries loading legal name verification during Roblox Wallet setup.',
        translationKey('Action.RetryLegalName', TranslationNamespace.Wallet),
      ),
      verifying: tPendingTranslation(
        "We're verifying your legal name. This usually takes a few seconds.",
        'Shown on the legal name row while the submitted legal name is being verified.',
        translationKey('Description.LegalNameVerifying', TranslationNamespace.Wallet),
      ),
      loadError: tPendingTranslation(
        "We couldn't load legal name verification. Please try again.",
        'Error shown on the legal name row when verification fails to load.',
        translationKey('Error.LegalNameVerificationLoad', TranslationNamespace.Wallet),
      ),
    }),
    [tPendingTranslation],
  );

  const rowState = getRowState(flow.screening?.status, flow.phase, flow.isLoading, flow.isError);
  // Only the action and retry rows have an action to disable.
  const shownBlocker =
    rowState.kind === 'action' || rowState.kind === 'retry' ? blockedBy : undefined;
  const loggedBlockerRef = useRef<WalletLegalNameRowBlocker | undefined>(undefined);
  useEffect(() => {
    if (shownBlocker !== undefined && shownBlocker !== loggedBlockerRef.current) {
      trackAttempt(logWalletLegalNameRowDisabled, { reason: shownBlocker });
    }
    loggedBlockerRef.current = shownBlocker;
  }, [shownBlocker, trackAttempt]);
  switch (rowState.kind) {
    case 'clear':
      // Verification locks the legal name, so it has no Edit once added.
      return (
        <ListItemVerify
          title={copy.title}
          description={copy.description}
          status='complete'
          statusLabel={statusLabels.complete}
          hasDivider={false}
        />
      );
    case 'verifying':
      return (
        <ListItemVerify
          title={copy.title}
          description={copy.verifying}
          status='pending'
          statusLabel={statusLabels.pending}
          hasDivider={false}
        />
      );
    case 'retry':
      return (
        <ListItemVerify
          title={copy.title}
          description={copy.loadError}
          status='incomplete'
          statusLabel={statusLabels.incomplete}
          actionLabel={copy.tryAgain}
          isActionEmphasized
          onAction={flow.tryAgain}
          isActionDisabled={isActionDisabled}
          hasDivider={false}
        />
      );
    case 'action':
      return (
        <ListItemVerify
          title={copy.title}
          description={copy.description}
          status='incomplete'
          statusLabel={statusLabels.incomplete}
          actionLabel={rowState.isContinue ? copy.continue : copy.add}
          isActionEmphasized
          onAction={flow.begin}
          isActionDisabled={isActionDisabled}
          isActionLoading={rowState.isLoading}
          hasDivider={false}
        />
      );
    default:
      return null;
  }
};

export default SanctionsScreeningRow;
