import type { FunctionComponent } from 'react';
import React, { useEffect, useState } from 'react';
import type { RobloxApiDevelopModelsUniverseModel } from '@rbx/client-develop/v1';
import type { RobloxGamesApiModelsResponsePlaceDetails } from '@rbx/client-games/v1';
import {
  Alert,
  Autocomplete,
  AutocompleteOption,
  Icon,
  Radio,
  RadioGroup,
  Toggle,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { useLocalStorage } from '@rbx/react-utilities';
import developClient from '@modules/clients/develop';
import gamesClient from '@modules/clients/games';
import itemConfigurationClient from '@modules/clients/itemconfiguration';
import { IXPLayers } from '@modules/clients/ixpExperiments';
import useIXPParameters from '@modules/miscellaneous/hooks/useIXPParameters';
import { Audience } from '../../common/audiences';
import { PurchasePlatformEnum, SaleLocationEnum } from '../helper/UnifiedFeeSystemConstants';
import SplitBar from './SplitBar';

export interface SelectedPlacesValidationState {
  /** Serialized selection key (`selectedPlaces.join(',')`) this validation result applies to. */
  placesKey: string;
  /** True only after async validation succeeds for every place in `placesKey`. */
  isValid: boolean;
}

export function getSelectedPlacesKey(selectedPlaces: readonly string[]): string {
  return selectedPlaces.join(',');
}

interface TPlaceSelectorInputs {
  numAllowedPlaces: number;
  disabled: boolean;
  selectedPlaces: Array<string>;
  availablePlaces: Array<string>;
  onValueChange: (value: string[]) => void;
  onInputValueChange: (value: string) => void;
  onValidationChange?: (state: SelectedPlacesValidationState) => void;
}

const PlaceIdSelector: FunctionComponent<React.PropsWithChildren<TPlaceSelectorInputs>> = ({
  numAllowedPlaces,
  disabled,
  selectedPlaces,
  availablePlaces,
  onValueChange,
  onInputValueChange,
  onValidationChange,
}) => {
  const { translate } = useTranslation();
  const [placeIdError, setPlaceIdError] = useState('');
  const [inputValue, setInputValue] = useState('');
  const inputRef = React.useRef<HTMLInputElement>(null);
  const {
    params: { enableAudiencesReplacement },
  } = useIXPParameters(IXPLayers.CreatorHubCreationsPermission);
  const audiencesReplacementOn = enableAudiencesReplacement === true;

  useEffect(() => {
    return () => {
      onValidationChange?.({ placesKey: '', isValid: false });
    };
  }, [onValidationChange]);

  useEffect(() => {
    let cancelled = false;
    const placesKey = getSelectedPlacesKey(selectedPlaces);

    const reportValidation = (isValid: boolean) => {
      if (!cancelled) {
        onValidationChange?.({ placesKey, isValid });
      }
    };

    async function validatePlaceIdList() {
      setPlaceIdError('');
      reportValidation(false);

      if (selectedPlaces.length === 0) {
        return;
      }

      let multigetDetails: RobloxGamesApiModelsResponsePlaceDetails[];
      try {
        const selectedPlacesAsInts = selectedPlaces.map((placeString: string) =>
          parseInt(placeString, 10),
        );
        multigetDetails = await gamesClient.multigetPlaceDetails(selectedPlacesAsInts);
      } catch {
        if (!cancelled) {
          setPlaceIdError('Message.PublishError');
        }
        return;
      }

      if (cancelled) {
        return;
      }

      if (multigetDetails.length !== selectedPlaces.length) {
        setPlaceIdError('Message.PlaceIDNotExperience');
        return;
      }

      const removeDupes: number[] = [];

      for (const multigetResponse of multigetDetails) {
        const vUniverseId = multigetResponse.universeId;
        if (vUniverseId === undefined) {
          setPlaceIdError('Message.PublishError');
          return;
        }

        let universeConfig: RobloxApiDevelopModelsUniverseModel;
        try {
          universeConfig = await developClient.getUniverseDetails(vUniverseId);
        } catch {
          if (!cancelled) {
            setPlaceIdError('Message.PublishError');
          }
          return;
        }

        if (cancelled) {
          return;
        }

        if (universeConfig === undefined) {
          setPlaceIdError('Message.PublishError');
          return;
        }

        if (universeConfig?.isArchived) {
          setPlaceIdError('Message.PlaceIDForArchivedEntered');
          return;
        }

        if (audiencesReplacementOn) {
          if (!universeConfig?.audiences?.includes(Audience.Public)) {
            setPlaceIdError('Message.PlaceIDForPrivateEntered');
            return;
          }
        } else if (universeConfig?.privacyType === 'Private') {
          setPlaceIdError('Message.PlaceIDForPrivateEntered');
          return;
        }

        if (!removeDupes.some((d) => d === vUniverseId)) {
          removeDupes.push(vUniverseId);
        } else {
          setPlaceIdError('Message.PlaceIDDuplicatesEntered');
          return;
        }
      }

      reportValidation(true);
    }

    void validatePlaceIdList();

    return () => {
      cancelled = true;
    };
  }, [selectedPlaces, audiencesReplacementOn, onValidationChange]);

  return (
    <div className='width-full'>
      <Autocomplete
        ref={inputRef}
        multiple
        multiSelectLayout='None'
        isDisabled={disabled}
        label={translate('Label.PlaceID')}
        removeLabel={(selected) => translate('Action.RemovePlaceID', { placeId: selected })}
        hasError={selectedPlaces.length === 0}
        value={selectedPlaces}
        inputValue={inputValue}
        onValueChange={(value) => {
          // Clear the typed text once a chip is committed so it doesn't linger in the field,
          // and return focus to the input (Foundation doesn't refocus after a multi-select commit).
          setInputValue('');
          onInputValueChange('');
          onValueChange(value);
          setTimeout(() => inputRef.current?.focus(), 0);
        }}
        onInputValueChange={(value) => {
          setInputValue(value);
          onInputValueChange(value);
        }}
        emptyState={translate('Label.InvalidPlaceID')}>
        {availablePlaces.map((place) => (
          <AutocompleteOption key={place} value={place} title={place} />
        ))}
      </Autocomplete>
      <div className='text-body-medium content-muted margin-top-[5px]'>
        {`${translate('Label.ExperienceCount', {
          experienceCount: `${selectedPlaces.length}`,
          totalExperiences: `${numAllowedPlaces}`,
        })}. ${translate('Label.ExperienceSelectorHelperText')}`}
      </div>
      {placeIdError !== '' && (
        <div className='inline-flex items-center content-system-warning text-body-medium margin-top-[5px]'>
          <Icon
            name='icon-filled-triangle-exclamation'
            size='Small'
            className='margin-right-[5px]'
          />
          <span>{translate(placeIdError)}</span>
        </div>
      )}
    </div>
  );
};

interface TSaleLocationAndRevenueProps {
  isBundle: boolean;
  targetId: string;
  isLimited: boolean;
  saleLocation: SaleLocationEnum;
  setSaleLocation: (saleLocation: SaleLocationEnum) => void;
  selectedPlaces: string[];
  setSelectedPlaces: (selectedPlaces: string[]) => void;
  availablePlaces: string[];
  setAvailablePlaces: (availablePlaces: string[]) => void;
  priceOffset: number;
  minimumPrice: number;
  isFree: boolean;
  isAvatarItemLicensingEnabled: boolean;
  /** License id of the agreement selected in the License Picker; scopes the IP-holder split. */
  licenseId?: string;
  /** Locks approval-gated sale location controls while an IP holder approval is active. */
  isApprovalLocked?: boolean;
  /** Reports async PlaceIdSelector validation state for the current `selectedPlaces`. */
  onSelectedPlacesValidationChange?: (state: SelectedPlacesValidationState) => void;
}

function SaleLocationAndRevenue(props: TSaleLocationAndRevenueProps) {
  const {
    isBundle,
    targetId,
    isLimited,
    saleLocation,
    setSaleLocation,
    selectedPlaces,
    setSelectedPlaces,
    availablePlaces,
    setAvailablePlaces,
    priceOffset,
    minimumPrice,
    isFree,
    isAvatarItemLicensingEnabled,
    licenseId,
    isApprovalLocked = false,
    onSelectedPlacesValidationChange,
  } = props;
  const { translate } = useTranslation();
  const [marketplaceEnabled, setMarketplaceEnabled] = useState(
    saleLocation !== SaleLocationEnum.ExperiencesAndDevAPIOnly &&
      saleLocation !== SaleLocationEnum.Invalid,
  );
  const [experiencesEnabled, setExperiencesEnabled] = useState(
    saleLocation !== SaleLocationEnum.MarketplaceOnly && saleLocation !== SaleLocationEnum.Invalid,
  );
  const [marketplaceRevenueSplit, setMarketplaceRevenueSplit] = useState<number[]>([]);
  const [experiencesRevenueSplit, setExperiencesRevenueSplit] = useState<number[]>([]);
  const [marketplaceIpHolderSplit, setMarketplaceIpHolderSplit] = useState(0);
  const [experiencesIpHolderSplit, setExperiencesIpHolderSplit] = useState(0);
  const [allExperiencesEnabled, setAllExperiencesEnabled] = useState(
    saleLocation === SaleLocationEnum.MarketplaceAndAllExperiences ||
      saleLocation === SaleLocationEnum.MarketplaceOnly,
  );
  const [increaseSplitBannerDismissed, setIncreaseSplitBannerDismissed] = useLocalStorage<boolean>(
    'increaseSplitBannerDismissed',
    false,
  );

  useEffect(() => {
    if (saleLocation === SaleLocationEnum.ExperiencesAndDevAPIOnly) {
      // oxlint-disable-next-line react/set-state-in-effect -- pre-existing EffectSetState pattern: syncing marketplace/experiences toggles from the saleLocation prop
      setMarketplaceEnabled(false);
      setExperiencesEnabled(true);
      setAllExperiencesEnabled(false);
    } else if (saleLocation === SaleLocationEnum.MarketplaceAndAllExperiences) {
      setMarketplaceEnabled(true);
      setExperiencesEnabled(true);
      setAllExperiencesEnabled(true);
    } else if (saleLocation === SaleLocationEnum.MarketplaceOnly) {
      setMarketplaceEnabled(true);
      setExperiencesEnabled(false);
    } else if (saleLocation === SaleLocationEnum.MarketplaceAndExperiencesById) {
      setMarketplaceEnabled(true);
      setExperiencesEnabled(true);
      setAllExperiencesEnabled(false);
    }
  }, [saleLocation]);

  useEffect(() => {
    // Update saleLocation based on changes to marketplaceEnabled and experiencesEnabled
    if (!marketplaceEnabled && experiencesEnabled) {
      setSaleLocation(SaleLocationEnum.ExperiencesAndDevAPIOnly);
    } else if (marketplaceEnabled && experiencesEnabled && allExperiencesEnabled) {
      setSaleLocation(SaleLocationEnum.MarketplaceAndAllExperiences);
    } else if (marketplaceEnabled && !experiencesEnabled) {
      setSaleLocation(SaleLocationEnum.MarketplaceOnly);
    } else if (marketplaceEnabled && experiencesEnabled && !allExperiencesEnabled) {
      setSaleLocation(SaleLocationEnum.MarketplaceAndExperiencesById);
    } else if (!marketplaceEnabled && !experiencesEnabled) {
      setSaleLocation(SaleLocationEnum.Invalid);
    }
  }, [marketplaceEnabled, experiencesEnabled, allExperiencesEnabled, setSaleLocation]);

  const latestCallNumber = React.useRef(0);

  useEffect(() => {
    const handler = setTimeout(() => {
      async function fetchRevenueSplits(callNumber: number) {
        if (isFree) {
          return;
        }
        // TODO @mryumae: durables - pass wear time to getRevenueSplit
        const marketplaceRevenueSplitCall = itemConfigurationClient.getRevenueSplit(
          isBundle,
          targetId,
          isLimited,
          minimumPrice,
          priceOffset,
          PurchasePlatformEnum.Marketplace,
          licenseId,
        );

        const experiencesRevenueSplitCall = itemConfigurationClient.getRevenueSplit(
          isBundle,
          targetId,
          isLimited,
          minimumPrice,
          priceOffset,
          PurchasePlatformEnum.InExperience,
          licenseId,
        );

        const [marketplaceRevenueSplitResponse, experiencesRevenueSplitResponse] =
          await Promise.all([marketplaceRevenueSplitCall, experiencesRevenueSplitCall]);

        if (callNumber !== latestCallNumber.current) {
          return;
        }

        setMarketplaceRevenueSplit([
          marketplaceRevenueSplitResponse.revenueSplit?.creatorSplitPercentage ?? 0,
          (marketplaceRevenueSplitResponse.revenueSplit?.marketplaceSplitPercentage ?? 0) +
            (marketplaceRevenueSplitResponse.revenueSplit?.sellerSplitPercentage ?? 0),
        ]);
        setExperiencesRevenueSplit([
          experiencesRevenueSplitResponse.revenueSplit?.creatorSplitPercentage ?? 0,
          experiencesRevenueSplitResponse.revenueSplit?.sellerSplitPercentage ?? 0,
          experiencesRevenueSplitResponse.revenueSplit?.marketplaceSplitPercentage ?? 0,
        ]);
        setMarketplaceIpHolderSplit(
          marketplaceRevenueSplitResponse.revenueSplit?.ipHolderSplitPercentage ?? 0,
        );
        setExperiencesIpHolderSplit(
          experiencesRevenueSplitResponse.revenueSplit?.ipHolderSplitPercentage ?? 0,
        );
      }
      const callNumber = latestCallNumber.current + 1;
      latestCallNumber.current = callNumber;
      void fetchRevenueSplits(callNumber);
    }, 300);

    return () => {
      clearTimeout(handler);
    };
  }, [isBundle, isLimited, minimumPrice, priceOffset, targetId, isFree, licenseId]);

  const MarketplaceNameKeys = ['Label.YourShare', 'Label.Roblox'];
  const ExperiencesNameKeys = ['Label.YourShare', 'Label.Experiences', 'Label.Roblox'];

  // When avatar item licensing is enabled (BE flag from ICA metadata) and the item
  // carries an IP-holder royalty, prepend the IP Holder Share segment to each split
  // bar. The creator bucket is already reduced server-side, so no further math here.
  const showMarketplaceIpHolder = isAvatarItemLicensingEnabled && marketplaceIpHolderSplit > 0;
  const showExperiencesIpHolder = isAvatarItemLicensingEnabled && experiencesIpHolderSplit > 0;
  const marketplaceSplitPercentages = showMarketplaceIpHolder
    ? [marketplaceIpHolderSplit, ...marketplaceRevenueSplit]
    : marketplaceRevenueSplit;
  const marketplaceSplitNames = showMarketplaceIpHolder
    ? ['Label.IPHolderShare', ...MarketplaceNameKeys]
    : MarketplaceNameKeys;
  const experiencesSplitPercentages = showExperiencesIpHolder
    ? [experiencesIpHolderSplit, ...experiencesRevenueSplit]
    : experiencesRevenueSplit;
  const experiencesSplitNames = showExperiencesIpHolder
    ? ['Label.IPHolderShare', ...ExperiencesNameKeys]
    : ExperiencesNameKeys;

  return (
    <div>
      <div className='text-heading-medium'>{translate('Label.SaleLocationAndRevenue')}</div>
      <div className='flex flex-col gap-[32px] margin-top-[32px]'>
        <div className='grid items-start gap-y-[16px] large:[grid-template-columns:5fr_1fr_6fr]'>
          <div className='flex flex-col gap-xsmall'>
            <div className='text-label-large'>{translate('Label.SellInMarketplace')}</div>
            <div className='text-body-medium content-muted'>
              {translate('Message.ShareDependsOnPrice')}
            </div>
          </div>
          <div>
            <Toggle
              aria-label='Enable Marketplace Toggle'
              isChecked={marketplaceEnabled}
              isDisabled={isApprovalLocked}
              onCheckedChange={() => {
                setMarketplaceEnabled(!marketplaceEnabled);
              }}
              size='Medium'
              placement='Start'
              label=''
            />
          </div>
          {marketplaceEnabled && !isFree && (
            <div className='flex flex-col gap-large'>
              <SplitBar percentages={marketplaceSplitPercentages} names={marketplaceSplitNames} />
              {!increaseSplitBannerDismissed && (
                <Alert
                  variant='Feedback'
                  severity='Info'
                  className='width-full'
                  hasCloseAffordance
                  closeLabel={translate('Action.Close')}
                  onDismiss={() => setIncreaseSplitBannerDismissed(true)}>
                  {translate('Message.HigherPriceIncreasesShare')}
                </Alert>
              )}
            </div>
          )}
        </div>
        <div className='grid items-start gap-y-[16px] large:[grid-template-columns:5fr_1fr_6fr]'>
          <div className='text-label-large'>{translate('Label.SellInExperiences')}</div>
          <div>
            <Toggle
              aria-label='Enable Experiences Toggle'
              isChecked={experiencesEnabled}
              isDisabled={isApprovalLocked}
              onCheckedChange={() => {
                setExperiencesEnabled(!experiencesEnabled);
              }}
              size='Medium'
              placement='Start'
              label=''
            />
          </div>
          {experiencesEnabled && !isFree && (
            <div>
              <SplitBar percentages={experiencesSplitPercentages} names={experiencesSplitNames} />
            </div>
          )}
        </div>
        {experiencesEnabled && (
          <div className='grid items-start gap-y-[16px] large:[grid-template-columns:5fr_7fr]'>
            <div className='flex flex-col gap-xsmall'>
              <div className='text-label-large'>{translate('Label.ExperienceLocations')}</div>
              <div className='text-body-medium content-muted'>
                {translate('Label.CanSellAllOrSpecificExperiences')}
              </div>
            </div>
            <div>
              <RadioGroup
                orientation='horizontal'
                className='!flex-row gap-x-large'
                size='Medium'
                aria-label='Experience Locations Radio Group'
                isDisabled={isApprovalLocked}
                value={allExperiencesEnabled ? 'all' : 'specific'}
                onValueChange={(value) => setAllExperiencesEnabled(value === 'all')}>
                <Radio
                  value='all'
                  label={translate('Label.AllExperiences')}
                  aria-label='AllExperiencesRadioButton'
                  isDisabled={!marketplaceEnabled || isApprovalLocked}
                />
                <Radio
                  value='specific'
                  label={translate('Label.SpecificExperiences')}
                  aria-label='SpecificExperiencesRadioButton'
                  isDisabled={isApprovalLocked}
                />
              </RadioGroup>
            </div>
          </div>
        )}
        {experiencesEnabled && !allExperiencesEnabled && (
          <div className='grid items-start gap-y-[16px] large:[grid-template-columns:5fr_7fr]'>
            <div className='padding-right-[20px] flex flex-col gap-xsmall'>
              <div className='text-label-large'>{translate('Label.ExperiencesbyPlaceId')}</div>
              <div className='text-body-medium content-muted'>
                {translate('Label.ExperiencesbyPlaceIdDescription')}
              </div>
            </div>
            <div>
              <PlaceIdSelector
                numAllowedPlaces={5}
                disabled={isApprovalLocked}
                selectedPlaces={selectedPlaces}
                availablePlaces={availablePlaces}
                onValidationChange={onSelectedPlacesValidationChange}
                onValueChange={(value) => {
                  const removeDupes: string[] = [];
                  value.forEach((v) => {
                    if (!removeDupes.some((p) => p === v)) {
                      removeDupes.push(v);
                    }
                  });
                  if (removeDupes.length <= 5) {
                    setSelectedPlaces(removeDupes);
                  }
                }}
                onInputValueChange={(value) => {
                  if (/^\d+$/.test(value)) {
                    setAvailablePlaces([value]);
                  } else {
                    setAvailablePlaces([]);
                  }
                }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default SaleLocationAndRevenue;
