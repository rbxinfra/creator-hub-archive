import type { WalletTransferStep } from './steps';

export interface TransferState {
  step: WalletTransferStep;
  selectedBeneficiaryId: string | null;
  amountInput: string;
  idempotencyKey: string | null;
  error: string | null;
}

export type TransferAction =
  | { type: 'reset' }
  | { type: 'showRecipients' }
  | { type: 'showBeneficiaryForm' }
  | { type: 'selectBeneficiary'; beneficiaryId: string }
  | { type: 'showAmount' }
  | { type: 'setAmount'; amountInput: string }
  | { type: 'showReview'; idempotencyKey: string }
  | { type: 'showError'; error: string }
  | { type: 'retryWithdrawal' }
  | { type: 'back' };

export const createInitialTransferState = (): TransferState => ({
  step: 'chooseAccount',
  selectedBeneficiaryId: null,
  amountInput: '',
  idempotencyKey: null,
  error: null,
});

export const transferReducer = (state: TransferState, action: TransferAction): TransferState => {
  switch (action.type) {
    case 'reset':
      return createInitialTransferState();
    case 'showRecipients':
      return { ...state, step: 'selectRecipient' };
    case 'showBeneficiaryForm':
      return { ...state, step: 'addBeneficiary', error: null };
    case 'selectBeneficiary':
      return { ...state, selectedBeneficiaryId: action.beneficiaryId };
    case 'showAmount':
      return { ...state, step: 'amount', error: null };
    case 'setAmount':
      return { ...state, amountInput: action.amountInput };
    case 'showReview':
      return { ...state, step: 'review', idempotencyKey: action.idempotencyKey };
    case 'showError':
      return { ...state, step: 'error', error: action.error };
    case 'retryWithdrawal':
      return state.idempotencyKey
        ? { ...state, step: 'review', error: null }
        : createInitialTransferState();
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
