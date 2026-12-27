import {
  type CSSProperties,
  type FunctionComponent,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  Icon,
} from '@rbx/foundation-ui';
import {
  BeneficiaryForm,
  canSubmitBeneficiaryForm,
  type AirwallexEnvironment,
  type AirwallexLocale,
  type BeneficiaryFormHandle,
  type BeneficiaryFormSubmission,
  type BeneficiaryFormStatus,
} from '../core/airwallex/BeneficiaryForm';
import { getBeneficiaryNickname } from '../core/airwallex/getBeneficiaryNickname';
import { getWalletAmountBucket } from '../core/amountBucket';
import { createIdempotencyKey } from '../core/createIdempotencyKey';
import { isWithdrawalInProgressError, isWithdrawalLimitExceededError } from '../core/errors';
import {
  useArchiveBeneficiary,
  useBeneficiaries,
  useBeneficiaryWithdrawalLimit,
  useInitiateWithdrawal,
  useSaveBeneficiary,
} from '../core/hooks';
import { moneyAttosToNumber } from '../core/money';
import { isMutationBusy } from '../core/queryCompat';
import {
  Currency,
  type InitiateWithdrawalResponse,
  type MoneyAttos,
  type WalletTarget,
} from '../core/types';
import { AmountStep } from './AmountStep';
import { BeneficiaryChallengeDialog } from './BeneficiaryChallengeDialog';
import { AccountRow, ChooseAccountStep } from './ChooseAccountStep';
import type { WalletTransferCopy } from './copy';
import { MaxRecipientAccounts, RecipientStep } from './RecipientStep';
import { ReviewStep } from './ReviewStep';
import type { WalletTransferStep } from './steps';
import { createInitialTransferState, getNextSubmission, transferReducer } from './transferState';
import type {
  WalletTransferTelemetryEvent,
  WalletTransferTelemetryEventName,
} from './transferTelemetry';
import type { WalletTransferRecipientAccount, WalletTransferSourceWallet } from './transferTypes';
import { useTransferAmounts } from './useTransferAmounts';

const DialogMinWidth = 376;
const AmountFormId = 'wallet-transfer-amount-form';

const DialogContentStyle: CSSProperties = {
  width: 'min(480px, calc(100vw - 32px))',
  maxWidth: 'none',
  minWidth: DialogMinWidth,
};

const BeneficiaryDialogContentStyle: CSSProperties = {
  width: 'min(720px, calc(100vw - 32px))',
  maxWidth: 'none',
  minWidth: DialogMinWidth,
};

const ConfirmArchiveContentStyle: CSSProperties = {
  width: 'min(440px, calc(100vw - 32px))',
  maxWidth: 'none',
};

const TransferHeader: FunctionComponent<{
  title: string;
  backLabel: string;
  canGoBack: boolean;
  isBackDisabled: boolean;
  onBack: () => void;
}> = ({ title, backLabel, canGoBack, isBackDisabled, onBack }) => (
  <DialogTitle className='text-heading-medium margin-top-none margin-bottom-none padding-bottom-none'>
    <span className='flex items-center' style={{ gap: 8 }}>
      {canGoBack ? (
        <button
          type='button'
          aria-label={backLabel}
          disabled={isBackDisabled}
          onClick={onBack}
          style={{
            alignItems: 'center',
            background: 'transparent',
            border: 'none',
            color: 'inherit',
            cursor: 'pointer',
            display: 'inline-flex',
            margin: 0,
            padding: 0,
          }}>
          <Icon name='icon-regular-chevron-large-left' size='Medium' className='content-emphasis' />
        </button>
      ) : null}
      <span>{title}</span>
    </span>
  </DialogTitle>
);

export type WalletTransferDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  airwallexEnvironment: AirwallexEnvironment;
  airwallexLocale?: AirwallexLocale;
  sourceWallet: WalletTransferSourceWallet;
  maxWithdrawAmount?: MoneyAttos;
  /** Number of decimal places accepted for this transfer currency. */
  currencyScale: number;
  copy: WalletTransferCopy;
  /**
   * Called once the withdrawal is initiated. Return a promise to keep the dialog open, with Confirm
   * loading, until it settles; the creator can still close the dialog meanwhile.
   */
  onSubmitted?: (
    amount: MoneyAttos,
    response: InitiateWithdrawalResponse,
    account: WalletTransferRecipientAccount,
  ) => void | Promise<unknown>;
  walletTarget?: WalletTarget;
  /**
   * When set, the creator can still add and manage recipients, but cannot continue to the amount
   * step; the notice explains why withdrawals are locked.
   */
  withdrawalLockedNotice?: string;
  /** Receives funnel events for analytics. Each open of the dialog gets a new `transfer_id`. */
  onTelemetryEvent?: (event: WalletTransferTelemetryEvent) => void;
};

type ChallengeOutcome = 'success' | 'failed' | 'cancelled';

const OpenWalletTransferDialog: FunctionComponent<WalletTransferDialogProps> = ({
  open,
  onOpenChange,
  airwallexEnvironment,
  airwallexLocale,
  sourceWallet,
  maxWithdrawAmount,
  currencyScale,
  copy,
  onSubmitted,
  walletTarget,
  withdrawalLockedNotice,
  onTelemetryEvent,
}) => {
  const [state, dispatch] = useReducer(transferReducer, undefined, createInitialTransferState);
  const isWithdrawalLocked = withdrawalLockedNotice !== undefined;
  const [beneficiaryStatus, setBeneficiaryStatus] = useState<BeneficiaryFormStatus>('initializing');
  const [archiveCandidate, setArchiveCandidate] = useState<WalletTransferRecipientAccount | null>(
    null,
  );
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const beneficiaryFormRef = useRef<BeneficiaryFormHandle>(null);
  const pendingBeneficiarySubmissionRef = useRef<BeneficiaryFormSubmission | null>(null);
  const [openedAt] = useState(() => new Date());
  const [transferId] = useState(createIdempotencyKey);
  const onTelemetryEventRef = useRef(onTelemetryEvent);
  const viewedStepRef = useRef<WalletTransferStep | null>(null);
  const hasLoggedLockedNoticeRef = useRef(false);
  const challengeStepRef = useRef<WalletTransferStep | null>(null);

  useEffect(() => {
    onTelemetryEventRef.current = onTelemetryEvent;
  }, [onTelemetryEvent]);

  const emitTelemetry = useCallback(
    (name: WalletTransferTelemetryEventName, params: Record<string, string> = {}) => {
      try {
        onTelemetryEventRef.current?.({ name, params: { transfer_id: transferId, ...params } });
      } catch {
        // Analytics must never change the outcome of a transfer.
      }
    },
    [transferId],
  );

  const handleChallengeShown = useCallback(() => {
    if (challengeStepRef.current === null) {
      challengeStepRef.current = state.step;
      emitTelemetry('beneficiary_challenge_shown');
    }
  }, [emitTelemetry, state.step]);

  const settleChallenge = useCallback(
    (outcome: ChallengeOutcome) => {
      if (challengeStepRef.current !== null) {
        challengeStepRef.current = null;
        emitTelemetry('beneficiary_challenge_result', { outcome });
      }
    },
    [emitTelemetry],
  );

  const beneficiariesQuery = useBeneficiaries(walletTarget, { enabled: open });
  const archiveMutation = useArchiveBeneficiary(walletTarget);
  const saveMutation = useSaveBeneficiary(walletTarget);
  const withdrawalMutation = useInitiateWithdrawal(walletTarget);
  const isArchiving = isMutationBusy(archiveMutation);
  const isSaving = isMutationBusy(saveMutation);
  const isSubmitting = isMutationBusy(withdrawalMutation);
  /*
    The form unmounts as soon as the dialog leaves `addBeneficiary`, so it
    cannot report that it left `submitting`. Scope that status to the step
    that renders the form.
  */
  const isCreatingBeneficiary =
    state.step === 'addBeneficiary' && beneficiaryStatus === 'submitting';
  /*
    Set while an over-limit rejection re-reads the limit, so Confirm can't resend and Back can't
    leave meanwhile. It is not part of `isBusy`: React Query pauses the read while offline, and the
    user must still be able to close the dialog.
  */
  const [isRereadingLimit, setIsRereadingLimit] = useState(false);
  /*
    Set while the host's `onSubmitted` promise is pending. It is not part of `isBusy`: the money has
    already moved, so the creator may close the dialog instead of waiting.
  */
  const [isAwaitingResult, setIsAwaitingResult] = useState(false);
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);
  const isBusy =
    isArchiving || isSaving || isSubmitting || isCreatingBeneficiary || archiveCandidate !== null;

  const accounts = useMemo(
    () =>
      (beneficiariesQuery.data?.beneficiaries ?? []).flatMap(
        (beneficiary, index): WalletTransferRecipientAccount[] => {
          const beneficiaryId = beneficiary.beneficiaryId;
          if (!beneficiaryId) {
            return [];
          }
          const nickname = beneficiary.nickname?.trim();
          return [
            {
              id: beneficiaryId,
              label:
                nickname && nickname.length > 0
                  ? nickname
                  : copy.numberedRecipientAccount(index + 1),
              beneficiary,
            },
          ];
        },
      ),
    [beneficiariesQuery.data?.beneficiaries, copy],
  );
  // With nothing to pick from, the recipient list would only offer "Add recipient", so skip it.
  const hasNoRecipients = beneficiariesQuery.isSuccess && accounts.length === 0;
  const selectedId =
    state.selectedBeneficiaryId ?? (accounts.length === 1 ? (accounts[0]?.id ?? null) : null);
  const selectedAccount = accounts.find(({ id }) => id === selectedId) ?? null;
  // Display only: a failed read hides the limit, and InitiateWithdrawal still enforces it.
  const withdrawalLimitQuery = useBeneficiaryWithdrawalLimit(selectedAccount?.id, walletTarget, {
    enabled: open,
    retry: false,
    // The limit frees up as earlier withdrawals leave its window, so re-check it on return.
    refetchOnWindowFocus: true,
  });
  /*
    Only a limit read since the dialog opened can block an amount: React Query shows cached data
    while it refetches, and keeps the last data when a refetch fails.
  */
  const withdrawalLimit =
    withdrawalLimitQuery.isFetchedAfterMount && !withdrawalLimitQuery.isError
      ? withdrawalLimitQuery.data?.withdrawalLimit
      : undefined;
  const {
    balanceMinorUnits,
    currency,
    dailyLimit,
    dailyLimitMinorUnits,
    fee,
    feeMinorUnits,
    isBalanceCapValid,
    minimumMinorUnits,
    minimumWithdrawal,
    parsedAmount,
    recipientAmount,
  } = useTransferAmounts(
    selectedAccount,
    maxWithdrawAmount,
    state.amountInput,
    currencyScale,
    withdrawalLimit?.remaining,
  );
  const unmetMinimum =
    balanceMinorUnits !== null &&
    minimumMinorUnits !== null &&
    balanceMinorUnits < minimumMinorUnits
      ? minimumWithdrawal
      : null;

  const close = useCallback(() => {
    if (!isBusy && archiveCandidate === null) {
      onOpenChange(false);
    }
  }, [archiveCandidate, isBusy, onOpenChange]);

  const isLockedNoticeVisible = state.step === 'chooseAccount' && isWithdrawalLocked;
  const isInProgressNoticeVisible = state.step === 'chooseAccount' && state.isWithdrawalInProgress;

  useEffect(() => {
    if (viewedStepRef.current !== state.step) {
      viewedStepRef.current = state.step;
      emitTelemetry('transfer_step_viewed', { step: state.step });
    }
  }, [emitTelemetry, state.step]);

  useEffect(() => {
    if (isLockedNoticeVisible && !hasLoggedLockedNoticeRef.current) {
      hasLoggedLockedNoticeRef.current = true;
      emitTelemetry('withdrawal_locked_viewed');
    }
  }, [emitTelemetry, isLockedNoticeVisible]);

  useEffect(() => {
    if (challengeStepRef.current !== 'addBeneficiary') {
      return;
    }
    if (beneficiaryStatus === 'ready' || beneficiaryStatus === 'valid') {
      settleChallenge('success');
    } else if (beneficiaryStatus === 'failed') {
      settleChallenge('failed');
    }
  }, [beneficiaryStatus, settleChallenge]);

  useEffect(() => {
    if (challengeStepRef.current !== null && challengeStepRef.current !== state.step) {
      settleChallenge('cancelled');
    }
  }, [settleChallenge, state.step]);

  useEffect(() => () => settleChallenge('cancelled'), [settleChallenge]);

  const reportBeneficiaryResult = (outcome: 'success' | 'failed' | 'invalid') => {
    emitTelemetry('beneficiary_add_result', { outcome });
    if (outcome !== 'invalid') {
      settleChallenge(outcome);
    }
  };

  const saveBeneficiary = async () => {
    if (
      isSaving ||
      (!pendingBeneficiarySubmissionRef.current && !canSubmitBeneficiaryForm(beneficiaryStatus))
    ) {
      return;
    }
    if (accounts.length >= MaxRecipientAccounts) {
      pendingBeneficiarySubmissionRef.current = null;
      dispatch({ type: 'showRecipients' });
      return;
    }

    let submission = pendingBeneficiarySubmissionRef.current;
    if (!submission) {
      const submitResult = (await beneficiaryFormRef.current?.submit()) ?? { outcome: 'failed' };
      if (submitResult.outcome === 'ignored') {
        return;
      }
      emitTelemetry('beneficiary_add_attempted');
      /*
        `create()` runs Airwallex's validation, and the element renders its own
        inline errors for whatever failed. Keep the user on the form instead of
        replacing it with our generic save error.
      */
      if (submitResult.outcome === 'invalid') {
        reportBeneficiaryResult('invalid');
        return;
      }
      if (submitResult.outcome === 'failed') {
        reportBeneficiaryResult('failed');
        dispatch({ type: 'showError', error: copy.saveRecipientError, operation: 'beneficiary' });
        return;
      }
      submission = submitResult;
      pendingBeneficiarySubmissionRef.current = submission;
    } else {
      emitTelemetry('beneficiary_add_attempted');
    }

    try {
      const saved = await saveMutation.mutateAsync({
        beneficiaryId: submission.beneficiaryId,
        nickname: getBeneficiaryNickname(submission.values),
      });
      if (!saved.beneficiaryId) {
        reportBeneficiaryResult('failed');
        dispatch({ type: 'showError', error: copy.saveRecipientError, operation: 'beneficiary' });
        return;
      }
      reportBeneficiaryResult('success');
      pendingBeneficiarySubmissionRef.current = null;
      dispatch({ type: 'selectBeneficiary', beneficiaryId: saved.beneficiaryId });
      dispatch({ type: 'back' });
    } catch {
      reportBeneficiaryResult('failed');
      dispatch({ type: 'showError', error: copy.saveRecipientError, operation: 'beneficiary' });
    }
  };

  const archiveBeneficiary = async () => {
    if (!archiveCandidate) {
      return;
    }
    try {
      await archiveMutation.mutateAsync(archiveCandidate.id);
      setArchiveCandidate(null);
      setArchiveError(null);
      if (state.selectedBeneficiaryId === archiveCandidate.id) {
        dispatch({ type: 'reset' });
        dispatch({ type: 'showRecipients' });
      }
    } catch {
      setArchiveError(copy.removeRecipientError);
    }
  };

  const submitWithdrawal = async () => {
    if (
      !selectedAccount ||
      !parsedAmount ||
      !recipientAmount ||
      feeMinorUnits === null ||
      !isBalanceCapValid ||
      (balanceMinorUnits !== null && parsedAmount.minorUnits > balanceMinorUnits) ||
      (minimumMinorUnits !== null && parsedAmount.minorUnits < minimumMinorUnits)
    ) {
      dispatch({ type: 'showError', error: copy.transferError, operation: 'withdrawal' });
      return;
    }
    const amountParams: Record<string, string> =
      parsedAmount.money.currency === Currency.Usd
        ? { amount_bucket: getWalletAmountBucket(moneyAttosToNumber(parsedAmount.money) ?? 0) }
        : {};
    emitTelemetry('withdrawal_attempted', amountParams);
    const submission = getNextSubmission(
      state.submissions,
      {
        groupId: walletTarget?.groupId,
        beneficiaryId: selectedAccount.id,
        amount: parsedAmount.money,
      },
      createIdempotencyKey,
    );
    dispatch({ type: 'recordSubmission', submission });
    let hasSubmitted = false;
    try {
      const response = await withdrawalMutation.mutateAsync({
        amountAttos: submission.amount,
        beneficiaryId: submission.beneficiaryId,
        clientIdempotencyKey: submission.idempotencyKey,
      });
      hasSubmitted = true;
      emitTelemetry('withdrawal_result', { outcome: 'success', ...amountParams });
      settleChallenge('success');
      const result = onSubmitted?.(parsedAmount.money, response, selectedAccount);
      if (result) {
        setIsAwaitingResult(true);
        await result.catch(() => undefined);
        // A dialog the creator closed meanwhile is gone; closing again could close a reopened one.
        if (!isMountedRef.current) {
          return;
        }
      }
      onOpenChange(false);
    } catch (err) {
      const isInProgress = isWithdrawalInProgressError(err);
      if (!hasSubmitted) {
        emitTelemetry('withdrawal_result', {
          outcome: isInProgress ? 'in_progress' : 'failed',
          ...amountParams,
        });
        settleChallenge('failed');
      }
      if (isWithdrawalLimitExceededError(err)) {
        // The limit shrank since the amount step. Re-read it before going back, so the Amount step
        // can explain the new limit; without it there is nothing to explain, so show the error.
        setIsRereadingLimit(true);
        const { isError } = await withdrawalLimitQuery.refetch();
        setIsRereadingLimit(false);
        dispatch(
          isError
            ? { type: 'showError', error: copy.transferError, operation: 'withdrawal' }
            : { type: 'showAmount' },
        );
        return;
      }
      dispatch(
        isInProgress
          ? { type: 'showWithdrawalInProgress' }
          : { type: 'showError', error: copy.transferError, operation: 'withdrawal' },
      );
    }
  };

  const titleByStep = {
    chooseAccount: copy.chooseAccountTitle,
    selectRecipient: copy.selectRecipientTitle,
    amount: copy.amountTitle,
    addBeneficiary: copy.addRecipientTitle,
    review: copy.reviewTitle,
    error: copy.errorTitle,
  };
  const canGoBack = state.step !== 'chooseAccount' && state.step !== 'error';
  const canContinue =
    (state.step === 'chooseAccount' || state.step === 'selectRecipient') &&
    selectedAccount !== null &&
    fee !== undefined &&
    feeMinorUnits !== null;
  const isAmountValid =
    parsedAmount !== null &&
    recipientAmount !== null &&
    feeMinorUnits !== null &&
    isBalanceCapValid &&
    (balanceMinorUnits === null || parsedAmount.minorUnits <= balanceMinorUnits) &&
    (dailyLimitMinorUnits === null || parsedAmount.minorUnits <= dailyLimitMinorUnits) &&
    (minimumMinorUnits === null || parsedAmount.minorUnits >= minimumMinorUnits);

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) {
            close();
          }
        }}
        size='Large'
        isModal
        hasCloseAffordance={!isBusy}
        closeLabel={copy.closeAction}>
        <DialogContent
          style={
            state.step === 'addBeneficiary' ? BeneficiaryDialogContentStyle : DialogContentStyle
          }>
          <DialogBody>
            <TransferHeader
              title={titleByStep[state.step]}
              backLabel={copy.backAction}
              canGoBack={canGoBack}
              isBackDisabled={isBusy || isRereadingLimit || isAwaitingResult}
              onBack={() => dispatch({ type: 'back' })}
            />
            {/* Stays mounted across steps: screen readers can skip a live region inserted with content. */}
            <output className='block'>
              {isInProgressNoticeVisible ? (
                <span className='flex items-start gap-medium margin-top-large padding-y-medium padding-x-large bg-shift-200 stroke-thin stroke-default radius-medium'>
                  <Icon
                    name='icon-filled-circle-i'
                    size='Medium'
                    className='content-system-emphasis shrink-0'
                    aria-hidden='true'
                  />
                  <span className='text-body-medium content-default'>
                    {copy.withdrawalInProgressNotice}
                  </span>
                </span>
              ) : null}
            </output>
            {state.step === 'chooseAccount' ? (
              <ChooseAccountStep
                copy={copy}
                sourceWallet={sourceWallet}
                balance={maxWithdrawAmount}
                unmetMinimum={unmetMinimum}
                selectedAccount={selectedAccount}
                hasDailyLimit={dailyLimit !== null}
                onSelectRecipient={() =>
                  dispatch({ type: hasNoRecipients ? 'showBeneficiaryForm' : 'showRecipients' })
                }
              />
            ) : null}
            {isLockedNoticeVisible ? (
              <p className='text-body-medium content-default margin-none padding-top-medium'>
                {withdrawalLockedNotice}
              </p>
            ) : null}
            {state.step === 'selectRecipient' ? (
              <RecipientStep
                copy={copy}
                accounts={accounts}
                selectedId={selectedId}
                isLoading={beneficiariesQuery.isLoading}
                isError={beneficiariesQuery.isError}
                isArchiving={isArchiving}
                onSelect={(beneficiaryId) => dispatch({ type: 'selectBeneficiary', beneficiaryId })}
                onAdd={() => dispatch({ type: 'showBeneficiaryForm' })}
                onArchive={setArchiveCandidate}
              />
            ) : null}
            {state.step === 'amount' && currency && fee && feeMinorUnits !== null ? (
              <AmountStep
                formId={AmountFormId}
                copy={copy}
                currency={currency}
                currencyScale={currencyScale}
                initialValue={state.amountInput}
                balance={maxWithdrawAmount}
                fee={fee}
                balanceMinorUnits={balanceMinorUnits}
                isBalanceCapValid={isBalanceCapValid}
                dailyLimit={dailyLimit}
                dailyLimitMinorUnits={dailyLimitMinorUnits}
                feeMinorUnits={feeMinorUnits}
                minimumWithdrawal={minimumWithdrawal}
                minimumMinorUnits={minimumMinorUnits}
                onAmountInputChange={(amountInput) => dispatch({ type: 'setAmount', amountInput })}
                onContinue={(amountInput) => {
                  dispatch({ type: 'setAmount', amountInput });
                  dispatch({ type: 'showReview' });
                }}
              />
            ) : null}
            {state.step === 'addBeneficiary' ? (
              <div className='flex flex-col width-full padding-top-medium'>
                <BeneficiaryForm
                  ref={beneficiaryFormRef}
                  environment={airwallexEnvironment}
                  id='wallet-transfer'
                  locale={airwallexLocale}
                  loadingLabel={copy.beneficiaryFormLoading}
                  errorLabel={copy.beneficiaryFormUnavailable}
                  onStatusChange={setBeneficiaryStatus}
                  walletTarget={walletTarget}
                />
              </div>
            ) : null}
            {state.step === 'review' &&
            parsedAmount &&
            fee &&
            recipientAmount &&
            selectedAccount ? (
              <ReviewStep
                copy={copy}
                amount={parsedAmount.money}
                fee={fee}
                recipientAmount={recipientAmount}
                sourceWallet={sourceWallet}
                account={selectedAccount}
                initiatedAt={openedAt}
              />
            ) : null}
            {state.step === 'error' ? (
              <p
                role='alert'
                className='text-body-medium content-default'
                style={{ margin: 0, paddingTop: 16 }}>
                {state.error}
              </p>
            ) : null}
          </DialogBody>
          <DialogFooter className='flex wrap gap-x-small gap-y-medium padding-top-none'>
            <Button
              variant='Emphasis'
              size='Medium'
              className='fill basis-0'
              type={state.step === 'amount' ? 'submit' : 'button'}
              form={state.step === 'amount' ? AmountFormId : undefined}
              isDisabled={
                isBusy ||
                isRereadingLimit ||
                isAwaitingResult ||
                ((state.step === 'chooseAccount' || state.step === 'selectRecipient') &&
                  !canContinue) ||
                (state.step === 'chooseAccount' && (isWithdrawalLocked || unmetMinimum !== null)) ||
                (state.step === 'amount' && !isAmountValid) ||
                (state.step === 'addBeneficiary' && !canSubmitBeneficiaryForm(beneficiaryStatus))
              }
              isLoading={isSaving || isSubmitting || isCreatingBeneficiary || isAwaitingResult}
              onClick={
                state.step === 'amount'
                  ? undefined
                  : (event) => {
                      // React 17 commits the step change before the click's default action, which
                      // would otherwise submit the amount form this button is about to point at.
                      event.preventDefault();
                      if (state.step === 'chooseAccount') {
                        dispatch({ type: 'showAmount' });
                      } else if (state.step === 'selectRecipient') {
                        dispatch({ type: 'back' });
                      } else if (state.step === 'addBeneficiary') {
                        void saveBeneficiary();
                      } else if (state.step === 'review') {
                        void submitWithdrawal();
                      } else if (pendingBeneficiarySubmissionRef.current) {
                        void saveBeneficiary();
                      } else {
                        dispatch({ type: 'retryWithdrawal' });
                      }
                    }
              }>
              {state.step === 'review'
                ? copy.confirmAction
                : state.step === 'addBeneficiary'
                  ? copy.saveAndContinueAction
                  : state.step === 'error'
                    ? copy.tryAgainAction
                    : copy.continueAction}
            </Button>
            {state.step !== 'error' ? (
              <Button
                variant='Standard'
                size='Medium'
                className='fill basis-0'
                isDisabled={isBusy}
                onClick={
                  state.step === 'addBeneficiary' || state.step === 'selectRecipient'
                    ? () => dispatch({ type: 'back' })
                    : close
                }>
                {copy.cancelAction}
              </Button>
            ) : null}
            {state.step === 'review' ? (
              <p className='text-body-medium content-default margin-none width-full'>
                {copy.reviewLegal}
              </p>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={archiveCandidate !== null}
        onOpenChange={(next) => {
          if (!next && !isArchiving) {
            setArchiveCandidate(null);
            setArchiveError(null);
          }
        }}
        size='Medium'
        isModal
        hasCloseAffordance={!isArchiving}
        closeLabel={copy.closeAction}>
        <DialogContent style={ConfirmArchiveContentStyle}>
          <DialogBody>
            <DialogTitle className='text-heading-small margin-top-none margin-bottom-medium padding-bottom-none'>
              {copy.removeAccountTitle}
            </DialogTitle>
            {archiveCandidate ? (
              <div className='flex flex-col' style={{ gap: 16, width: '100%' }}>
                <AccountRow icon='icon-regular-building-bank' title={archiveCandidate.label} />
                <p className='text-body-medium content-default margin-none'>
                  {copy.removeAccountDescription}
                </p>
                {archiveError ? (
                  <p role='alert' className='text-body-medium content-system-alert margin-none'>
                    {archiveError}
                  </p>
                ) : null}
              </div>
            ) : null}
          </DialogBody>
          <DialogFooter className='flex gap-x-small padding-top-large'>
            <Button
              variant='Alert'
              size='Medium'
              className='fill basis-0'
              isLoading={isArchiving}
              onClick={archiveBeneficiary}>
              {copy.deleteAction}
            </Button>
            <Button
              variant='Standard'
              size='Medium'
              className='fill basis-0'
              isDisabled={isArchiving}
              onClick={() => setArchiveCandidate(null)}>
              {copy.cancelAction}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {open ? (
        <BeneficiaryChallengeDialog
          title={copy.twoStepVerificationTitle}
          onShown={handleChallengeShown}
        />
      ) : null}
    </>
  );
};

export const WalletTransferDialog: FunctionComponent<WalletTransferDialogProps> = (props) =>
  props.open ? <OpenWalletTransferDialog {...props} /> : null;

export type { WalletTransferRecipientAccount, WalletTransferSourceWallet };
