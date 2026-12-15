import { useCallback, useState } from 'react';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  Divider,
  Icon,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import type { ItemConfigurationCollectiblesMetadataResponse } from '@modules/clients/itemconfiguration';
import itemConfigurationClient from '@modules/clients/itemconfiguration';
import tryParseResponseError from '@modules/clients/utils/tryParseResponseError';
import { useSnackbarAlert } from '@modules/miscellaneous/hooks';
import { buildSaleLocationModel, computePriceInRobux } from '../helper/savePanelRequestBuilder';
import { DefaultMaxCollectiblePrice, SaleLocationEnum } from '../helper/UnifiedFeeSystemConstants';
import type { AgreementWindow } from '../helper/UnifiedFeeSystemHelper';
import RestockConfirmDialog, { CONFIRM_DIALOG_MIN_WIDTH } from './RestockConfirmDialog';

interface SavePanelProps {
  updateDisplayInfoOnly: boolean;
  isBundle: boolean;
  targetId: number;
  name: string;
  description: string;
  collectibleItemId: string;
  isOnSale: boolean;
  limit: number | undefined;
  isResellable: boolean;
  originalIsResellable: boolean;
  optionalPriceFloor: number | undefined;
  priceOffset: number | undefined;
  isFree: boolean;
  saleLocation: SaleLocationEnum;
  selectedPlaces: string[];
  isSaveDisabled: boolean;
  /** The linked license agreement hasn't resolved yet — still loading, the lookup failed even
   * after retries, or it settled without finding this agreement. Block Save rather than risk
   * submitting a resale value whose agreement-imposed restriction can't be confirmed. */
  licenseAgreementUnresolved?: boolean;
  /** The selected agreement can no longer carry a sale at all (status/window). Combined with
   * isOnSale below to block saving on-sale under it - saving not-for-sale stays allowed
   * regardless, the same "delisting" carve-out the update-time licensing validator applies. */
  isLicensedSaleBlocked?: boolean;
  /** The selected agreement's sale window, if any. Whenever it has an end time, the backend
   * requires an off-sale bound before allowing an on-sale save under it. */
  agreementWindow?: AgreementWindow;
  collectiblesMetadata?: ItemConfigurationCollectiblesMetadataResponse;
  scheduledStartDate?: Date | null;
  scheduledEndDate?: Date | null;
  scheduledSaleChanged?: boolean;
  setOriginalSaleStatus?: (isOnSale: boolean) => void;
  setOriginalIsResellable?: (isResellable: boolean) => void;
  setPreSaveScheduledStartDate?: (originalStartDate: Date | null) => void;
  setPreSaveScheduledEndDate?: (originalEndDate: Date | null) => void;
  optOutFromRegionalPricing: boolean;
  displayInfoChanged: boolean;
  quantity?: number;
  originalQuantity?: number;
  restockingFee?: number;
  setQuantity?: (quantity: number) => void;
  setOriginalQuantity?: (quantity: number) => void;
  setLastRestockedTime?: (time: string) => void;
  maxRestockQuantityPerOp?: number;
}

function SavePanel(props: SavePanelProps) {
  const {
    updateDisplayInfoOnly,
    isBundle,
    targetId,
    name,
    description,
    collectibleItemId,
    isOnSale,
    limit,
    isResellable,
    originalIsResellable,
    optionalPriceFloor,
    priceOffset,
    isFree,
    saleLocation,
    selectedPlaces,
    isSaveDisabled,
    licenseAgreementUnresolved = false,
    isLicensedSaleBlocked = false,
    agreementWindow,
    collectiblesMetadata,
    scheduledStartDate,
    scheduledEndDate,
    scheduledSaleChanged,
    setOriginalSaleStatus,
    setOriginalIsResellable,
    setPreSaveScheduledStartDate,
    setPreSaveScheduledEndDate,
    optOutFromRegionalPricing,
    displayInfoChanged,
    quantity,
    originalQuantity,
    restockingFee,
    setOriginalQuantity,
    setLastRestockedTime,
    maxRestockQuantityPerOp,
  } = props;
  const [saveErrorMessage, setSaveErrorMessage] = useState('');
  const [showSaveErrorDialog, setShowSaveErrorDialog] = useState(false);
  const [showPresaveDialog, setShowPresaveDialog] = useState(false);
  const [showRestockDialog, setShowRestockDialog] = useState(false);
  const [isRestocking, setIsRestocking] = useState(false);
  const { translate } = useTranslation();

  const showSnackbarMessage = useSnackbarAlert();
  const showSuccessToast = useCallback(() => {
    showSnackbarMessage('success', translate('Message.ChangesSuccessfullySaved'));
  }, [showSnackbarMessage, translate]);

  const maxCollectiblePrice =
    collectiblesMetadata?.maxCollectiblePrice ?? DefaultMaxCollectiblePrice;
  const priceValid =
    (optionalPriceFloor === undefined || optionalPriceFloor <= maxCollectiblePrice) &&
    (priceOffset === undefined || priceOffset <= maxCollectiblePrice);
  const additionalQty =
    quantity !== undefined && originalQuantity !== undefined ? quantity - originalQuantity : 0;
  const restockQuantityValid =
    additionalQty <= 0 ||
    maxRestockQuantityPerOp === undefined ||
    additionalQty <= maxRestockQuantityPerOp;
  // Whenever the agreement has an end time, the backend requires an off-sale bound before an
  // on-sale save under it - mirrors AvatarItemLicensingValidator's
  // OffSaleTimeRequiredForAgreement check.
  const isMissingRequiredOffSaleTime =
    isOnSale && agreementWindow?.endTime != null && scheduledEndDate == null;

  const isSaveAllowed =
    !isSaveDisabled &&
    priceValid &&
    restockQuantityValid &&
    !licenseAgreementUnresolved &&
    !(isLicensedSaleBlocked && isOnSale) &&
    !isMissingRequiredOffSaleTime;

  const pendingRestock =
    quantity !== undefined && originalQuantity !== undefined && quantity > originalQuantity;

  const handleSaveChanges = async () => {
    setShowPresaveDialog(false);
    setShowRestockDialog(false);
    if (saleLocation === SaleLocationEnum.Invalid) {
      setSaveErrorMessage('Message.MissingSaleLocations');
      setShowSaveErrorDialog(true);
      return;
    }

    const saleLocationModel = buildSaleLocationModel(saleLocation, selectedPlaces);

    let restockSucceeded = false;

    try {
      if (displayInfoChanged) {
        await itemConfigurationClient.updateCollectibleItemDisplayInfo(
          isBundle,
          targetId,
          name,
          description,
        );
      }

      if (updateDisplayInfoOnly) {
        showSuccessToast();
        return;
      }

      // Perform restock first, then config update. Track restock success separately
      // so we can surface partial-success if the config update fails afterward.
      if (pendingRestock && restockingFee !== undefined) {
        setIsRestocking(true);
        const newTotalQuantity = quantity;
        await itemConfigurationClient.restockCollectible(
          collectibleItemId,
          newTotalQuantity,
          restockingFee,
        );
        restockSucceeded = true;
        if (setOriginalQuantity) {
          setOriginalQuantity(quantity);
        }
        if (setLastRestockedTime) {
          setLastRestockedTime(new Date().toISOString());
        }
        setIsRestocking(false);
      }

      const priceInRobux = computePriceInRobux({
        isFree,
        optionalPriceFloor,
      });

      // Don't need to call cancel if just updating the scheduled sale
      if (scheduledSaleChanged && scheduledStartDate === null && scheduledEndDate === null) {
        await itemConfigurationClient.cancelScheduledSaleStatus(collectibleItemId);
      }
      await itemConfigurationClient.updateCollectibleInformation(
        collectibleItemId,
        saleLocationModel,
        isOnSale,
        limit ?? 0,
        isResellable,
        priceInRobux,
        priceOffset ?? 0,
        isFree,
        scheduledStartDate,
        scheduledEndDate,
        optOutFromRegionalPricing,
      );
      if (setOriginalSaleStatus) {
        setOriginalSaleStatus(isOnSale);
      }
      if (setOriginalIsResellable) {
        setOriginalIsResellable(isResellable);
      }
      if (setPreSaveScheduledStartDate) {
        setPreSaveScheduledStartDate(scheduledStartDate ?? null);
      }
      if (setPreSaveScheduledEndDate) {
        setPreSaveScheduledEndDate(scheduledEndDate ?? null);
      }
      showSuccessToast();
    } catch (e) {
      if (restockSucceeded) {
        setSaveErrorMessage('Message.RestockSucceededButConfigFailed');
        setIsRestocking(false);
        setShowSaveErrorDialog(true);
        return;
      }

      const error = await tryParseResponseError(e);
      switch (error?.code) {
        case undefined:
          setSaveErrorMessage('Message.UnknownError');
          break;
        case 12:
          setSaveErrorMessage('Message.MissingGroupPermission');
          break;
        case 18:
          setSaveErrorMessage('Message.UserDoesNotOwnItem');
          break;
        case 26:
          setSaveErrorMessage('Message.NameOrDescriptionModerated');
          break;
        case 61:
          setSaveErrorMessage('Message.InvalidSaleStatus');
          break;
        case 72:
          setSaveErrorMessage('Message.ItemIsModeratedOrPendingReview');
          break;
        case 75:
          setSaveErrorMessage('Message.ItemHasArchivedDependencies');
          break;
        case 76:
          setSaveErrorMessage('Message.ItemIsDelisted');
          break;
        case 79:
          setSaveErrorMessage('Message.InvalidSaleLocation');
          break;
        case 106:
          setSaveErrorMessage('Message.MissingIdVerification');
          break;
        case 125:
          setSaveErrorMessage('Message.MissingTwoStepVerification');
          break;
        case 107:
          setSaveErrorMessage('Message.CreationAccessBlocked');
          break;
        case 108:
          setSaveErrorMessage('Message.MissingPremiumSubscription');
          break;
        case 109:
          setSaveErrorMessage('Message.GroupOwnerMissingPremiumSubscription');
          break;
        case 118:
          setSaveErrorMessage('Message.GrantedItemCannotBePublished');
          break;
        case 70:
          setSaveErrorMessage('Message.NotEnoughRobuxForRestock');
          break;
        case 135:
          setSaveErrorMessage('Message.RestockingNotEnabled');
          break;
        case 136:
          setSaveErrorMessage('Message.ItemNotEligibleForRestocking');
          break;
        case 137:
          setSaveErrorMessage('Message.InvalidAgreedRestockingFee');
          break;
        case 138:
          setSaveErrorMessage('Message.FailedToRestock');
          break;
        case 139:
          setSaveErrorMessage('Message.InvalidRestockQuantity');
          break;
        case 140:
          setSaveErrorMessage('Message.FailedToFetchRestockingFee');
          break;
        case 142:
          setSaveErrorMessage('Message.ResaleLockedAfterRestock');
          break;
        case 157:
          setSaveErrorMessage('Message.NameContainsReservedKeyword');
          break;
        default:
          setSaveErrorMessage('Message.UnknownError');
      }
      setIsRestocking(false);
      setShowSaveErrorDialog(true);
    }
  };

  const handleSaveClick = () => {
    if (pendingRestock) {
      setShowRestockDialog(true);
    } else if (originalIsResellable !== isResellable) {
      setShowPresaveDialog(true);
    } else {
      void handleSaveChanges();
    }
  };

  const saveButtonLabel = isRestocking
    ? translate('Action.Restocking')
    : translate('Action.SaveChanges');

  return (
    <div>
      <div className='grid items-center margin-top-[40px] large:[grid-template-columns:3fr_1fr]'>
        {pendingRestock ? (
          <>
            <div className='flex items-center padding-right-[12px]'>
              <span className='text-heading-medium margin-right-[12px]'>
                {translate('Label.RestockingFee')}
              </span>
              <Icon name='icon-filled-robux' />
              <span className='text-heading-medium margin-x-[8px]'>
                {restockingFee !== undefined
                  ? restockingFee.toLocaleString()
                  : translate('Label.Calculating')}
              </span>
            </div>
            <div>
              <Button
                variant='Emphasis'
                className='text-no-wrap min-width-[130px]'
                isDisabled={!isSaveAllowed || isRestocking || restockingFee === undefined}
                onClick={handleSaveClick}>
                {saveButtonLabel}
              </Button>
            </div>
          </>
        ) : (
          <div className='flex items-center padding-right-[12px]'>
            <Button
              variant='Emphasis'
              className='text-no-wrap min-width-[130px]'
              isDisabled={!isSaveAllowed || isRestocking}
              onClick={handleSaveClick}>
              {saveButtonLabel}
            </Button>
          </div>
        )}
      </div>
      <Dialog
        open={showSaveErrorDialog}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setShowSaveErrorDialog(false);
          }
        }}
        size='Medium'
        isModal
        hasCloseAffordance={false}>
        <DialogContent>
          <DialogBody>
            <DialogTitle className='text-heading-small margin-none'>
              {translate('Message.SavingUnsuccessful')}
            </DialogTitle>
            <Divider className='margin-y-[24px]' />
            <span className='text-body-medium'>{`${translate('Message.SaveErrorMsgPrefix')} ${translate(saveErrorMessage)}`}</span>
          </DialogBody>
          <DialogFooter>
            <div className='flex gap-small'>
              <Button
                variant='Emphasis'
                type='button'
                onClick={() => setShowSaveErrorDialog(false)}>
                {translate('Action.Ok')}
              </Button>
              <Button
                variant='Standard'
                type='button'
                onClick={() => setShowSaveErrorDialog(false)}>
                {translate('Action.Cancel')}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={showPresaveDialog}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setShowPresaveDialog(false);
          }
        }}
        size='Medium'
        isModal
        hasCloseAffordance={false}>
        <DialogContent style={{ minWidth: CONFIRM_DIALOG_MIN_WIDTH }}>
          <DialogBody>
            <DialogTitle className='text-heading-small text-align-x-center margin-none'>
              {translate('Label.ConfirmChanges')}
            </DialogTitle>
            <Divider className='margin-y-[24px]' />
            <span className='text-body-medium'>{translate('Message.PresaveDialogInfo')}</span>
            {isResellable && (
              <>
                <div className='grid items-center padding-[16px] [grid-template-columns:1fr_1fr]'>
                  <span className='text-body-medium'>{translate('Label.Resellable')}</span>
                  <span className='text-body-medium content-muted'>{translate('Action.Yes')}</span>
                </div>
                <Divider />
              </>
            )}
          </DialogBody>
          <DialogFooter>
            <div className='flex gap-small'>
              <Button
                variant='Emphasis'
                type='button'
                onClick={() => {
                  void handleSaveChanges();
                }}>
                {translate('Action.SaveChanges')}
              </Button>
              <Button variant='Standard' type='button' onClick={() => setShowPresaveDialog(false)}>
                {translate('Action.Cancel')}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <RestockConfirmDialog
        open={showRestockDialog}
        onConfirm={handleSaveChanges}
        onCancel={() => setShowRestockDialog(false)}
        quantity={quantity}
        originalQuantity={originalQuantity}
        restockingFee={restockingFee}
      />
    </div>
  );
}

export default SavePanel;
