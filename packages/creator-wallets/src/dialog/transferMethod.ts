import type { WalletBeneficiary } from '../core/types';
import type { WalletTransferCopy } from './copy';

const AchClearingSystems: ReadonlySet<string> = new Set(['ACH', 'NEXT_DAY_ACH']);
const WireClearingSystems: ReadonlySet<string> = new Set(['FEDWIRE', 'FED_WIRE']);

/** The beneficiary's display transfer method, or undefined when it should be hidden. */
export const getTransferMethodLabel = (
  beneficiary: WalletBeneficiary,
  copy: WalletTransferCopy,
): string | undefined => {
  const { localClearingSystem } = beneficiary;
  if (!localClearingSystem) {
    return undefined;
  }
  if (AchClearingSystems.has(localClearingSystem)) {
    return copy.achTransferMethod;
  }
  return WireClearingSystems.has(localClearingSystem) ? copy.wireTransferMethod : undefined;
};
