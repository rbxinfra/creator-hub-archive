import type { MoneyAttos } from '../core/types';
import type { WalletTransferStep } from './steps';

/** A withdrawal request sent from this dialog, with the idempotency key it went out under. */
export interface TransferSubmission {
  idempotencyKey: string;
  groupId: string | undefined;
  beneficiaryId: string;
  amount: MoneyAttos;
}

export interface TransferState {
  step: WalletTransferStep;
  selectedBeneficiaryId: string | null;
  amountInput: string;
  /** Every request sent while the dialog is open, kept even after a reset. */
  submissions: TransferSubmission[];
  error: string | null;
  /** The operation behind `error`, which decides where Try again goes. */
  failedOperation: TransferOperation | null;
  isWithdrawalInProgress: boolean;
}

export type TransferOperation = 'withdrawal' | 'beneficiary';

export type TransferAction =
  | { type: 'reset' }
  | { type: 'showRecipients' }
  | { type: 'showBeneficiaryForm' }
  | { type: 'selectBeneficiary'; beneficiaryId: string }
  | { type: 'showAmount' }
  | { type: 'setAmount'; amountInput: string }
  | { type: 'showReview' }
  | { type: 'recordSubmission'; submission: TransferSubmission }
  | { type: 'showError'; error: string; operation: TransferOperation }
  | { type: 'showWithdrawalInProgress' }
  | { type: 'retryWithdrawal' }
  | { type: 'back' };

export const createInitialTransferState = (): TransferState => ({
  step: 'chooseAccount',
  selectedBeneficiaryId: null,
  amountInput: '',
  submissions: [],
  error: null,
  failedOperation: null,
  isWithdrawalInProgress: false,
});

const isSameMoney = (a: MoneyAttos, b: MoneyAttos) =>
  a.currency === b.currency && a.units === b.units && a.attos === b.attos;

/**
 * Reuses the key of any earlier identical request from this dialog, so a resubmit after an
 * ambiguous or in-progress failure is deduplicated by the backend even if other requests were sent
 * in between. A wallet, recipient and amount not sent before goes out under a new key.
 */
export const getNextSubmission = (
  submissions: readonly TransferSubmission[],
  request: Omit<TransferSubmission, 'idempotencyKey'>,
  createKey: () => string,
): TransferSubmission =>
  submissions.find(
    (submission) =>
      submission.groupId === request.groupId &&
      submission.beneficiaryId === request.beneficiaryId &&
      isSameMoney(submission.amount, request.amount),
  ) ?? { ...request, idempotencyKey: createKey() };

export const transferReducer = (state: TransferState, action: TransferAction): TransferState => {
  switch (action.type) {
    case 'reset':
      return { ...createInitialTransferState(), submissions: state.submissions };
    case 'showRecipients':
      return { ...state, step: 'selectRecipient' };
    case 'showBeneficiaryForm':
      return { ...state, step: 'addBeneficiary', error: null };
    case 'selectBeneficiary':
      return { ...state, selectedBeneficiaryId: action.beneficiaryId };
    case 'showAmount':
      return { ...state, step: 'amount', error: null, isWithdrawalInProgress: false };
    case 'setAmount':
      return { ...state, amountInput: action.amountInput };
    case 'showReview':
      return { ...state, step: 'review' };
    case 'recordSubmission':
      return state.submissions.includes(action.submission)
        ? state
        : { ...state, submissions: [...state.submissions, action.submission] };
    case 'showError':
      return { ...state, step: 'error', error: action.error, failedOperation: action.operation };
    case 'showWithdrawalInProgress':
      return { ...state, step: 'chooseAccount', error: null, isWithdrawalInProgress: true };
    case 'retryWithdrawal':
      return state.failedOperation === 'withdrawal'
        ? { ...state, step: 'review', error: null, failedOperation: null }
        : { ...createInitialTransferState(), submissions: state.submissions };
    case 'back': {
      const previousStep: Partial<Record<WalletTransferStep, WalletTransferStep>> = {
        selectRecipient: 'chooseAccount',
        addBeneficiary: 'chooseAccount',
        amount: 'chooseAccount',
        review: 'amount',
        error: 'chooseAccount',
      };
      return { ...state, step: previousStep[state.step] ?? state.step, error: null };
    }
    default: {
      const unhandled: never = action;
      return unhandled;
    }
  }
};
