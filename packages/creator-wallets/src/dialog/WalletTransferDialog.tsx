import {
  type CSSProperties,
  type FunctionComponent,
  useCallback,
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
import { createIdempotencyKey } from '../core/createIdempotencyKey';
import {
  useArchiveBeneficiary,
  useBeneficiaries,
  useInitiateWithdrawal,
  useSaveBeneficiary,
} from '../core/hooks';
import { isMutationBusy } from '../core/queryCompat';
import type { InitiateWithdrawalResponse, MoneyAttos, WalletTarget } from '../core/types';
import { AmountStep } from './AmountStep';
import { BeneficiaryChallengeDialog } from './BeneficiaryChallengeDialog';
import { AccountRow, ChooseAccountStep } from './ChooseAccountStep';
import type { WalletTransferCopy } from './copy';
import { RecipientStep } from './RecipientStep';
import { ReviewStep } from './ReviewStep';
import { createInitialTransferState, transferReducer } from './transferState';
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
  onAccountTermsOpen?: () => void;
  onReviewTermsOpen?: () => void;
  onSubmitted?: (
    amount: MoneyAttos,
    response: InitiateWithdrawalResponse,
    account: WalletTransferRecipientAccount,
  ) => void;
  walletTarget?: WalletTarget;
  /**
   * When set, the creator can still add and manage recipients, but cannot continue to the amount
   * step; the notice explains why withdrawals are locked.
   */
  withdrawalLockedNotice?: string;
};

const OpenWalletTransferDialog: FunctionComponent<WalletTransferDialogProps> = ({
  open,
  onOpenChange,
  airwallexEnvironment,
  airwallexLocale,
  sourceWallet,
  maxWithdrawAmount,
  currencyScale,
  copy,
  onAccountTermsOpen,
  onReviewTermsOpen,
  onSubmitted,
  walletTarget,
  withdrawalLockedNotice,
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
  const selectedId =
    state.selectedBeneficiaryId ?? (accounts.length === 1 ? (accounts[0]?.id ?? null) : null);
  const selectedAccount = accounts.find(({ id }) => id === selectedId) ?? null;
  const {
    balanceMinorUnits,
    currency,
    fee,
    feeMinorUnits,
    isBalanceCapValid,
    parsedAmount,
    recipientAmount,
  } = useTransferAmounts(selectedAccount, maxWithdrawAmount, state.amountInput, currencyScale);

  const close = useCallback(() => {
    if (!isBusy && archiveCandidate === null) {
      onOpenChange(false);
    }
  }, [archiveCandidate, isBusy, onOpenChange]);

  const saveBeneficiary = async () => {
    if (
      isSaving ||
      (!pendingBeneficiarySubmissionRef.current && !canSubmitBeneficiaryForm(beneficiaryStatus))
    ) {
      return;
    }

    let submission = pendingBeneficiarySubmissionRef.current;
    if (!submission) {
      const submitResult = (await beneficiaryFormRef.current?.submit()) ?? { outcome: 'failed' };
      /*
        `create()` runs Airwallex's validation, and the element renders its own
        inline errors for whatever failed. Keep the user on the form instead of
        replacing it with our generic save error.
      */
      if (submitResult.outcome === 'invalid' || submitResult.outcome === 'ignored') {
        return;
      }
      if (submitResult.outcome === 'failed') {
        dispatch({ type: 'showError', error: copy.saveRecipientError });
        return;
      }
      submission = submitResult;
      pendingBeneficiarySubmissionRef.current = submission;
    }

    try {
      const saved = await saveMutation.mutateAsync({
        beneficiaryId: submission.beneficiaryId,
        nickname: getBeneficiaryNickname(submission.values),
      });
      if (!saved.beneficiaryId) {
        dispatch({ type: 'showError', error: copy.saveRecipientError });
        return;
      }
      pendingBeneficiarySubmissionRef.current = null;
      dispatch({ type: 'selectBeneficiary', beneficiaryId: saved.beneficiaryId });
      dispatch({ type: 'back' });
    } catch {
      dispatch({ type: 'showError', error: copy.saveRecipientError });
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
      !state.idempotencyKey ||
      !recipientAmount ||
      feeMinorUnits === null ||
      !isBalanceCapValid ||
      (balanceMinorUnits !== null && parsedAmount.minorUnits > balanceMinorUnits)
    ) {
      dispatch({ type: 'showError', error: copy.transferError });
      return;
    }
    try {
      const response = await withdrawalMutation.mutateAsync({
        amountAttos: parsedAmount.money,
        beneficiaryId: selectedAccount.id,
        clientIdempotencyKey: state.idempotencyKey,
      });
      onOpenChange(false);
      onSubmitted?.(parsedAmount.money, response, selectedAccount);
    } catch {
      dispatch({ type: 'showError', error: copy.transferError });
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
    (balanceMinorUnits === null || parsedAmount.minorUnits <= balanceMinorUnits);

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
              isBackDisabled={isBusy}
              onBack={() => dispatch({ type: 'back' })}
            />
            {state.step === 'chooseAccount' ? (
              <ChooseAccountStep
                copy={copy}
                sourceWallet={sourceWallet}
                balance={maxWithdrawAmount}
                selectedAccount={selectedAccount}
                onSelectRecipient={() => dispatch({ type: 'showRecipients' })}
                onTermsOpen={onAccountTermsOpen}
              />
            ) : null}
            {state.step === 'chooseAccount' && isWithdrawalLocked ? (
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
                feeMinorUnits={feeMinorUnits}
                onAmountInputChange={(amountInput) => dispatch({ type: 'setAmount', amountInput })}
                onContinue={(amountInput) => {
                  dispatch({ type: 'setAmount', amountInput });
                  dispatch({ type: 'showReview', idempotencyKey: createIdempotencyKey() });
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
                onTermsOpen={onReviewTermsOpen}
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
          <DialogFooter className='flex gap-x-small padding-top-none'>
            <Button
              variant='Emphasis'
              size='Medium'
              className='fill basis-0'
              type={state.step === 'amount' ? 'submit' : 'button'}
              form={state.step === 'amount' ? AmountFormId : undefined}
              isDisabled={
                isBusy ||
                ((state.step === 'chooseAccount' || state.step === 'selectRecipient') &&
                  !canContinue) ||
                (state.step === 'chooseAccount' && isWithdrawalLocked) ||
                (state.step === 'amount' && !isAmountValid) ||
                (state.step === 'addBeneficiary' && !canSubmitBeneficiaryForm(beneficiaryStatus))
              }
              isLoading={isSaving || isSubmitting || isCreatingBeneficiary}
              onClick={
                state.step === 'amount'
                  ? undefined
                  : () => {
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
      {open && state.step === 'addBeneficiary' ? (
        <BeneficiaryChallengeDialog title={copy.twoStepVerificationTitle} />
      ) : null}
    </>
  );
};

export const WalletTransferDialog: FunctionComponent<WalletTransferDialogProps> = (props) =>
  props.open ? <OpenWalletTransferDialog {...props} /> : null;

export type { WalletTransferRecipientAccount, WalletTransferSourceWallet };
