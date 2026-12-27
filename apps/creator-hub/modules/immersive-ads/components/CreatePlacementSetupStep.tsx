import { useCallback, useState } from 'react';
import {
  Button,
  Checkbox,
  Divider,
  Icon,
  IconButton,
  TextInput,
  Tooltip,
  TooltipTrigger,
} from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Thumbnail2d, ThumbnailTypes } from '@rbx/thumbnails';
import { Avatar, TableBody, TableCell, TableHead, TableRow } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { docs } from '@modules/miscellaneous/urls/creatorHub';
import TableBase from '@modules/monetization-shared/table-v1/TableBase';
import {
  MAX_PLACEMENT_NAME_LENGTH,
  hasPlacementNameSpecialCharacters,
  placementNameSpecialCharacters,
} from '../types/placementTypes';
import type { RewardItem } from '../types/rewardTypes';
import AddRewardItemModal from './AddRewardItemModal';
import StatusBadge from './StatusBadge';

const DEFAULT_MAX_REWARD_ITEMS = 1;
const EMPTY_PRODUCT_IDS: number[] = [];

interface CreatePlacementSetupStepProps {
  impressions: string;
  onImpressionsChange: (value: string) => void;
  isExcludeLikelyPayers: boolean;
  onExcludeLikelyPayersChange: (value: boolean) => void;
  rewardItems: RewardItem[];
  onRewardItemsChange: (rewardItems: RewardItem[]) => void;
  maxRewardItems?: number;
  existingProductIds?: number[];
  /** Shows an editable placement name field when set. */
  placementName?: string;
  onPlacementNameChange?: (value: string) => void;
  showFrequencyCapping?: boolean;
  showPwRRobuxRewards?: boolean;
}

const CreatePlacementSetupStep = ({
  impressions,
  onImpressionsChange,
  isExcludeLikelyPayers,
  onExcludeLikelyPayersChange,
  rewardItems,
  onRewardItemsChange,
  maxRewardItems = DEFAULT_MAX_REWARD_ITEMS,
  existingProductIds = EMPTY_PRODUCT_IDS,
  placementName,
  onPlacementNameChange,
  showFrequencyCapping = true,
  showPwRRobuxRewards = false,
}: CreatePlacementSetupStepProps) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const placementNameLabel = translate(
    translationKey('Heading.PlacementName', TranslationNamespace.ImmersiveAdsAnalytics),
  );
  const hasPlacementNameError =
    placementName != null && hasPlacementNameSpecialCharacters(placementName);
  const rewardCount = rewardItems.length;
  const frequencyCap = Number(impressions);
  const hasFrequencyCapError = !Number.isInteger(frequencyCap) || frequencyCap <= 0;

  const handleCloseAddModal = useCallback(() => {
    setIsAddModalOpen(false);
  }, []);

  const handleOpenAddModal = useCallback(() => {
    setIsAddModalOpen(true);
  }, []);

  const handleAddRewardItem = useCallback(
    (newRewardItem: RewardItem) => {
      onRewardItemsChange([...rewardItems, newRewardItem]);
      setIsAddModalOpen(false);
    },
    [onRewardItemsChange, rewardItems],
  );

  return (
    <div className='flex flex-col gap-large padding-y-small'>
      {placementName != null && (
        <TextInput
          variant='Standard'
          size='Medium'
          label={placementNameLabel}
          placeholder={placementNameLabel}
          value={placementName}
          maxLength={MAX_PLACEMENT_NAME_LENGTH}
          isRequired
          onChange={(e) => onPlacementNameChange?.(e.target.value)}
          hasError={hasPlacementNameError}
          error={
            hasPlacementNameError
              ? tPendingTranslation(
                  'We do not allow these characters for this field: {characters}',
                  'Validation message under the placement name field; {characters} is a space-separated list of disallowed characters.',
                  translationKey(
                    'Error.PlacementNameInvalidCharacters',
                    TranslationNamespace.ImmersiveAdsAnalytics,
                  ),
                  { characters: placementNameSpecialCharacters.join(' ') },
                )
              : undefined
          }
        />
      )}

      {/* Reward items table */}
      <div className='flex flex-col gap-small'>
        <div className='flex flex-col gap-none'>
          <div className='flex items-baseline gap-small'>
            <span className='text-title-large'>
              {translate(
                translationKey('Title.RewardItems', TranslationNamespace.ImmersiveAdsAnalytics),
              )}
            </span>
            <span className='text-body-medium content-muted'>
              {translate(
                translationKey(
                  'Label.RewardItemsCount',
                  TranslationNamespace.ImmersiveAdsAnalytics,
                ),
                { count: String(rewardCount), max: String(maxRewardItems) },
              )}
            </span>
          </div>
          <span className='text-body-small content-muted'>
            {translate(
              translationKey('Description.RewardItems', TranslationNamespace.ImmersiveAdsAnalytics),
            )}
          </span>
        </div>
        {rewardItems.length === 0 ? (
          <TableBase>
            <TableBody>
              <TableRow>
                <TableCell
                  colSpan={4}
                  align='center'
                  className='[border-top:var(--stroke-thin)_solid_var(--color-stroke-default)] [border-top-left-radius:var(--radius-medium)] [border-top-right-radius:var(--radius-medium)]'>
                  <div className='flex flex-col items-center gap-medium padding-y-xxlarge text-align-x-center'>
                    <div className='relative flex size-[55px] items-center justify-center'>
                      <div className='absolute size-[55px] opacity-[0.16] stroke-standard [border-color:var(--color-content-emphasis)] [border-radius:5px] [transform:rotate(-15deg)]' />
                      <Icon
                        name='icon-regular-gift-box'
                        size='XXLarge'
                        className='content-emphasis'
                      />
                    </div>
                    <div className='flex flex-col gap-xsmall'>
                      <h2 className='text-heading-small margin-none'>
                        {translate(
                          translationKey(
                            'Title.AddRewardsTable',
                            TranslationNamespace.ImmersiveAdsAnalytics,
                          ),
                        )}
                      </h2>
                      <p className='text-body-small content-muted margin-none max-width-[480px]'>
                        {translate(
                          translationKey(
                            'Subtitle.AddRewardsTable',
                            TranslationNamespace.ImmersiveAdsAnalytics,
                          ),
                        )}
                      </p>
                    </div>
                    <div className='flex gap-small'>
                      <Button
                        variant='Standard'
                        size='Medium'
                        isDisabled={rewardCount >= maxRewardItems}
                        onClick={handleOpenAddModal}>
                        {translate(
                          translationKey(
                            'Action.AddItem',
                            TranslationNamespace.ImmersiveAdsAnalytics,
                          ),
                        )}
                      </Button>
                      <Button
                        as='a'
                        href={docs.getRewardedVideoUrl()}
                        target='_blank'
                        rel='noreferrer'
                        variant='Utility'
                        size='Medium'>
                        {translate(
                          translationKey(
                            'Label.LearnMore',
                            TranslationNamespace.ImmersiveAdsAnalytics,
                          ),
                        )}
                      </Button>
                    </div>
                  </div>
                </TableCell>
              </TableRow>
            </TableBody>
          </TableBase>
        ) : (
          <>
            <TableBase>
              <colgroup>
                <col className='width-[30%]' />
                <col className='width-[30%]' />
                <col className='width-[30%]' />
                <col className='width-[10%]' />
              </colgroup>
              <TableHead>
                <TableRow>
                  <TableCell className='padding-y-[8px]'>
                    {translate(
                      translationKey(
                        'Label.DeveloperProduct',
                        TranslationNamespace.ImmersiveAdsAnalytics,
                      ),
                    )}
                  </TableCell>
                  <TableCell className='padding-y-[8px]'>
                    {translate(
                      translationKey(
                        'Label.DeveloperProductID',
                        TranslationNamespace.ImmersiveAdsAnalytics,
                      ),
                    )}
                  </TableCell>
                  <TableCell className='padding-y-[8px]'>
                    {translate(
                      translationKey('Label.Status', TranslationNamespace.ImmersiveAdsAnalytics),
                    )}
                  </TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {rewardItems.map((rewardItem, index) => (
                  <TableRow key={rewardItem.productId}>
                    <TableCell>
                      <div className='flex items-center gap-small'>
                        {rewardItem.imageAssetId ? (
                          <Avatar variant='rounded' alt={rewardItem.name} className='size-600'>
                            <Thumbnail2d
                              type={ThumbnailTypes.assetThumbnail}
                              targetId={rewardItem.imageAssetId}
                              alt={rewardItem.name}
                            />
                          </Avatar>
                        ) : null}
                        <span>{rewardItem.name || '—'}</span>
                      </div>
                    </TableCell>
                    <TableCell>{rewardItem.productId}</TableCell>
                    <TableCell>
                      <StatusBadge type='reward' status={rewardItem.status} />
                    </TableCell>
                    <TableCell align='right' className='padding-y-[4px]'>
                      <IconButton
                        icon='icon-regular-x'
                        size='Small'
                        variant='Utility'
                        ariaLabel={translate(
                          translationKey(
                            'Action.RemoveRewardItem',
                            TranslationNamespace.ImmersiveAdsAnalytics,
                          ),
                        )}
                        onClick={() =>
                          onRewardItemsChange(
                            rewardItems.filter((_, itemIndex) => itemIndex !== index),
                          )
                        }
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </TableBase>
            <div>
              <Button
                variant='Utility'
                size='Small'
                icon='icon-filled-plus-large'
                isDisabled={rewardCount >= maxRewardItems}
                onClick={handleOpenAddModal}>
                {translate(
                  translationKey('Action.AddItem', TranslationNamespace.ImmersiveAdsAnalytics),
                )}
              </Button>
            </div>
          </>
        )}
      </div>

      <AddRewardItemModal
        isOpen={isAddModalOpen}
        onClose={handleCloseAddModal}
        onAdd={handleAddRewardItem}
        existingProductIds={existingProductIds}
      />

      <div className='padding-y-medium'>
        <Divider variant='Standard' />
      </div>

      {/* Advanced settings */}
      <div className='flex flex-col gap-xlarge'>
        <h2 className='text-heading-small margin-none'>
          {translate(
            translationKey('Title.AdvancedSettings', TranslationNamespace.ImmersiveAdsAnalytics),
          )}
        </h2>

        {/* Exclude likely payers checkbox */}
        <div className='flex items-center gap-xsmall'>
          <Checkbox
            size='Medium'
            placement='Start'
            isChecked={isExcludeLikelyPayers}
            onCheckedChange={(checked) => onExcludeLikelyPayersChange(checked === true)}
            label={translate(
              translationKey(
                'Label.ExcludeLikelyPayers',
                TranslationNamespace.ImmersiveAdsAnalytics,
              ),
            )}
          />
          <Tooltip
            title={translate(
              translationKey(
                'Description.ExcludeLikelyPayers',
                TranslationNamespace.ImmersiveAdsAnalytics,
              ),
            )}
            position='right-center'
            contentClassName='max-width-[250px] [font-weight:700]'>
            <TooltipTrigger asChild>
              <span className='inline-flex'>
                <Icon name='icon-regular-circle-i' size='Small' />
              </span>
            </TooltipTrigger>
          </Tooltip>
        </div>

        {/* Frequency capping */}
        {showFrequencyCapping && (
          <div className='flex flex-col gap-small'>
            <div className='flex items-center gap-xsmall'>
              <span className='text-title-large'>
                {translate(
                  translationKey(
                    'Title.FrequencyCapping',
                    TranslationNamespace.ImmersiveAdsAnalytics,
                  ),
                )}
              </span>
              <Tooltip
                title={translate(
                  translationKey(
                    'Description.FrequencyCapping',
                    TranslationNamespace.ImmersiveAdsAnalytics,
                  ),
                )}
                position='right-center'
                contentClassName='max-width-[250px] [font-weight:700]'>
                <TooltipTrigger asChild>
                  <span className='inline-flex'>
                    <Icon name='icon-regular-circle-i' size='Small' />
                  </span>
                </TooltipTrigger>
              </Tooltip>
            </div>

            {/* Impressions row */}
            <div className='flex items-center gap-small'>
              <span className='text-title-medium'>
                {translate(
                  translationKey('Label.Impressions', TranslationNamespace.ImmersiveAdsAnalytics),
                )}
              </span>
            </div>
            <div className='flex items-center gap-small'>
              <TextInput
                variant='Standard'
                size='Medium'
                value={impressions}
                onChange={(e) => onImpressionsChange(e.target.value)}
                hasError={hasFrequencyCapError}
                className='width-full max-width-[160px]'
              />
              <span className='text-body-medium content-muted'>
                {showPwRRobuxRewards
                  ? translate(
                      translationKey(
                        'Label.ImpressionsUnitWithRobuxRewards',
                        TranslationNamespace.ImmersiveAdsAnalytics,
                      ),
                    )
                  : translate(
                      translationKey(
                        'Label.ImpressionsUnit',
                        TranslationNamespace.ImmersiveAdsAnalytics,
                      ),
                    )}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default withTranslation(CreatePlacementSetupStep, [
  TranslationNamespace.ImmersiveAdsAnalytics,
]);
